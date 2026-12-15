//! Tug of Tails escrow.
//!
//! One PDA per match holds both players' stakes. The referee (the game server) can only
//! pay the pot to one of the two players or refund both. If the referee never settles,
//! anyone can refund both players after the settle deadline.
use anchor_lang::prelude::*;
use anchor_lang::system_program;

declare_id!("4MNurqpQDUaqWzbP9tbz3DgbqBZKGD17GEM4hQBEDCcj");

pub const MIN_STAKE: u64 = 10_000_000; // 0.01 SOL
pub const MAX_STAKE: u64 = 5_000_000_000; // 5 SOL
pub const SETTLE_WINDOW: i64 = 15 * 60; // seconds after join
pub const MAX_FEE_BPS: u16 = 1_000;

pub const STATE_OPEN: u8 = 0;
pub const STATE_JOINED: u8 = 1;
pub const STATE_SETTLED: u8 = 2;
pub const STATE_CANCELLED: u8 = 3;
pub const STATE_REFUNDED: u8 = 4;

pub const OUTCOME_CREATOR: u8 = 0;
pub const OUTCOME_JOINER: u8 = 1;
pub const OUTCOME_DRAW: u8 = 2;
pub const OUTCOME_NONE: u8 = 255;

#[program]
pub mod tug_escrow {
    use super::*;

    /// One-time setup: who referees matches and where fees go.
    pub fn initialize(ctx: Context<Initialize>, referee: Pubkey, treasury: Pubkey, fee_bps: u16) -> Result<()> {
        require!(fee_bps <= MAX_FEE_BPS, EscrowError::FeeTooHigh);
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        c.referee = referee;
        c.treasury = treasury;
        c.fee_bps = fee_bps;
        c.bump = ctx.bumps.config;
        Ok(())
    }

    /// Admin can rotate the referee / treasury / fee.
    pub fn update_config(ctx: Context<UpdateConfig>, referee: Pubkey, treasury: Pubkey, fee_bps: u16) -> Result<()> {
        require!(fee_bps <= MAX_FEE_BPS, EscrowError::FeeTooHigh);
        let c = &mut ctx.accounts.config;
        c.referee = referee;
        c.treasury = treasury;
        c.fee_bps = fee_bps;
        Ok(())
    }

    /// Creator opens a match and deposits their stake. `commit` = sha256 of their picks + salt.
    pub fn create_match(ctx: Context<CreateMatch>, match_id: [u8; 16], stake: u64, commit: [u8; 32], join_window: i64) -> Result<()> {
        require!((MIN_STAKE..=MAX_STAKE).contains(&stake), EscrowError::BadStake);
        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer { from: ctx.accounts.creator.to_account_info(), to: ctx.accounts.match_account.to_account_info() },
            ),
            stake,
        )?;
        let now = Clock::get()?.unix_timestamp;
        let m = &mut ctx.accounts.match_account;
        m.match_id = match_id;
        m.creator = ctx.accounts.creator.key();
        m.joiner = Pubkey::default();
        m.stake = stake;
        m.state = STATE_OPEN;
        m.creator_commit = commit;
        m.joiner_commit = [0u8; 32];
        m.created_at = now;
        m.join_deadline = now + join_window.clamp(60, 24 * 3600);
        m.settle_deadline = 0;
        m.outcome = OUTCOME_NONE;
        m.result_hash = [0u8; 32];
        m.bump = ctx.bumps.match_account;
        emit!(MatchCreated { match_id, creator: m.creator, stake });
        Ok(())
    }

    /// Rival (or the house, for staked CPU matches) matches the stake.
    pub fn join_match(ctx: Context<JoinMatch>, commit: [u8; 32]) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let (stake, state, creator, deadline) = {
            let m = &ctx.accounts.match_account;
            (m.stake, m.state, m.creator, m.join_deadline)
        };
        require!(state == STATE_OPEN, EscrowError::NotOpen);
        require!(now <= deadline, EscrowError::JoinClosed);
        require_keys_neq!(ctx.accounts.joiner.key(), creator, EscrowError::SelfJoin);
        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer { from: ctx.accounts.joiner.to_account_info(), to: ctx.accounts.match_account.to_account_info() },
            ),
            stake,
        )?;
        let m = &mut ctx.accounts.match_account;
        m.joiner = ctx.accounts.joiner.key();
        m.joiner_commit = commit;
        m.state = STATE_JOINED;
        m.settle_deadline = now + SETTLE_WINDOW;
        emit!(MatchJoined { match_id: m.match_id, joiner: m.joiner });
        Ok(())
    }

    /// Referee reports the result. Funds can only go to a player (minus fee) or back to both.
    /// `result_hash` = sha256 of the canonical match log (prices, ticks, teams), published off-chain.
    pub fn settle(ctx: Context<Settle>, outcome: u8, result_hash: [u8; 32]) -> Result<()> {
        let (state, stake) = {
            let m = &ctx.accounts.match_account;
            (m.state, m.stake)
        };
        require!(state == STATE_JOINED, EscrowError::NotJoined);
        require!(outcome <= OUTCOME_DRAW, EscrowError::BadOutcome);
        let pot = stake.checked_mul(2).ok_or(EscrowError::MathOverflow)?;
        let fee = if outcome == OUTCOME_DRAW {
            0
        } else {
            pot.checked_mul(ctx.accounts.config.fee_bps as u64).ok_or(EscrowError::MathOverflow)? / 10_000
        };
        let vault = ctx.accounts.match_account.to_account_info();
        match outcome {
            OUTCOME_CREATOR => {
                move_lamports(&vault, &ctx.accounts.creator.to_account_info(), pot - fee)?;
                move_lamports(&vault, &ctx.accounts.treasury.to_account_info(), fee)?;
            }
            OUTCOME_JOINER => {
                move_lamports(&vault, &ctx.accounts.joiner.to_account_info(), pot - fee)?;
                move_lamports(&vault, &ctx.accounts.treasury.to_account_info(), fee)?;
            }
            _ => {
                move_lamports(&vault, &ctx.accounts.creator.to_account_info(), stake)?;
                move_lamports(&vault, &ctx.accounts.joiner.to_account_info(), stake)?;
            }
        }
        let m = &mut ctx.accounts.match_account;
        m.state = STATE_SETTLED;
        m.outcome = outcome;
        m.result_hash = result_hash;
        emit!(MatchSettled { match_id: m.match_id, outcome, result_hash, payout: if outcome == OUTCOME_DRAW { stake } else { pot - fee } });
        Ok(())
    }

    /// Creator takes their stake back if nobody joined.
    pub fn cancel(ctx: Context<Cancel>) -> Result<()> {
        let (state, stake) = {
            let m = &ctx.accounts.match_account;
            (m.state, m.stake)
        };
        require!(state == STATE_OPEN, EscrowError::NotOpen);
        let vault = ctx.accounts.match_account.to_account_info();
        move_lamports(&vault, &ctx.accounts.creator.to_account_info(), stake)?;
        ctx.accounts.match_account.state = STATE_CANCELLED;
        Ok(())
    }

    /// Safety valve: if the referee goes quiet, anyone can refund both players after the deadline.
    pub fn refund_expired(ctx: Context<RefundExpired>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let (state, stake, deadline) = {
            let m = &ctx.accounts.match_account;
            (m.state, m.stake, m.settle_deadline)
        };
        require!(state == STATE_JOINED, EscrowError::NotJoined);
        require!(now > deadline, EscrowError::NotExpired);
        let vault = ctx.accounts.match_account.to_account_info();
        move_lamports(&vault, &ctx.accounts.creator.to_account_info(), stake)?;
        move_lamports(&vault, &ctx.accounts.joiner.to_account_info(), stake)?;
        ctx.accounts.match_account.state = STATE_REFUNDED;
        Ok(())
    }
}

/// Move lamports out of a program-owned account. Never dips below rent-exempt.
fn move_lamports(from: &AccountInfo, to: &AccountInfo, amount: u64) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    let rent_floor = Rent::get()?.minimum_balance(from.data_len());
    let have = from.lamports();
    require!(have.checked_sub(amount).ok_or(EscrowError::MathOverflow)? >= rent_floor, EscrowError::MathOverflow);
    **from.try_borrow_mut_lamports()? = have - amount;
    let to_have = to.lamports();
    **to.try_borrow_mut_lamports()? = to_have.checked_add(amount).ok_or(EscrowError::MathOverflow)?;
    Ok(())
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(match_id: [u8; 16])]
pub struct CreateMatch<'info> {
    #[account(init, payer = creator, space = 8 + MatchAccount::INIT_SPACE, seeds = [b"match", match_id.as_ref()], bump)]
    pub match_account: Account<'info, MatchAccount>,
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinMatch<'info> {
    #[account(mut, seeds = [b"match", match_account.match_id.as_ref()], bump = match_account.bump)]
    pub match_account: Account<'info, MatchAccount>,
    #[account(mut)]
    pub joiner: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(mut, seeds = [b"match", match_account.match_id.as_ref()], bump = match_account.bump)]
    pub match_account: Account<'info, MatchAccount>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = referee, has_one = treasury)]
    pub config: Account<'info, Config>,
    pub referee: Signer<'info>,
    /// CHECK: must be the match creator (checked by address constraint)
    #[account(mut, address = match_account.creator @ EscrowError::WrongPlayer)]
    pub creator: UncheckedAccount<'info>,
    /// CHECK: must be the match joiner (checked by address constraint)
    #[account(mut, address = match_account.joiner @ EscrowError::WrongPlayer)]
    pub joiner: UncheckedAccount<'info>,
    /// CHECK: must equal config.treasury (has_one)
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Cancel<'info> {
    #[account(mut, seeds = [b"match", match_account.match_id.as_ref()], bump = match_account.bump, has_one = creator)]
    pub match_account: Account<'info, MatchAccount>,
    #[account(mut)]
    pub creator: Signer<'info>,
}

#[derive(Accounts)]
pub struct RefundExpired<'info> {
    #[account(mut, seeds = [b"match", match_account.match_id.as_ref()], bump = match_account.bump, has_one = creator, has_one = joiner)]
    pub match_account: Account<'info, MatchAccount>,
    /// CHECK: checked by has_one
    #[account(mut)]
    pub creator: UncheckedAccount<'info>,
    /// CHECK: checked by has_one
    #[account(mut)]
    pub joiner: UncheckedAccount<'info>,
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub referee: Pubkey,
    pub treasury: Pubkey,
    pub fee_bps: u16,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct MatchAccount {
    pub match_id: [u8; 16],
    pub creator: Pubkey,
    pub joiner: Pubkey,
    pub stake: u64,
    pub state: u8,
    pub creator_commit: [u8; 32],
    pub joiner_commit: [u8; 32],
    pub created_at: i64,
    pub join_deadline: i64,
    pub settle_deadline: i64,
    pub outcome: u8,
    pub result_hash: [u8; 32],
    pub bump: u8,
}

#[event]
pub struct MatchCreated {
    pub match_id: [u8; 16],
    pub creator: Pubkey,
    pub stake: u64,
}

#[event]
pub struct MatchJoined {
    pub match_id: [u8; 16],
    pub joiner: Pubkey,
}

#[event]
pub struct MatchSettled {
    pub match_id: [u8; 16],
    pub outcome: u8,
    pub result_hash: [u8; 32],
    pub payout: u64,
}

#[error_code]
pub enum EscrowError {
    #[msg("Stake must be between 0.01 and 5 SOL")]
    BadStake,
    #[msg("Match is not open")]
    NotOpen,
    #[msg("The join window has closed")]
    JoinClosed,
    #[msg("You can't join your own match")]
    SelfJoin,
    #[msg("Match has not been joined")]
    NotJoined,
    #[msg("Outcome must be 0 (creator), 1 (joiner) or 2 (draw)")]
    BadOutcome,
    #[msg("The settle deadline has not passed yet")]
    NotExpired,
    #[msg("Arithmetic error")]
    MathOverflow,
    #[msg("Fee too high")]
    FeeTooHigh,
    #[msg("Account does not match the match's players")]
    WrongPlayer,
}
