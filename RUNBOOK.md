# Year End Bash: host runbook

Live site: https://phoenixfamilygames.vercel.app

## Setup (before 6:30 PM)
1. Host laptop (connected to the projector): open `/#/host`, enter the PIN (default 3112), then press **Open projector screen**. Drag that window to the projector, press F11, and click **Click to enable sound** once.
2. Six team laptops, one fixed URL each (also listed with Copy buttons in the host console):
   `/#/team/aagna`, `/#/team/upasana`, `/#/team/dharma`, `/#/team/gyan`, `/#/team/vairagya`, `/#/team/bhakti`. The host table shows each laptop as online.
3. Phones: everyone scans the QR on the projector, enters a name and picks a team.
4. Keep only one host window open. A refresh is safe: the game resumes where it was.

## Running the show
- **Start Snake & Ladder** (set the rounds first; 12 is about 20 minutes). The team laptop rolls, and the 2 players answer on the laptop.
- **Start Hot Seat**: 6 rounds, one per team. Lifelines: 50:50, Ask the Team, Ask the Sabha (all phones vote).
- **Rapid Fire 1 (60 s)** and **Rapid Fire 2 (30 s)**: everyone plays on their phone. Team score is the average.
- **Final results** shows the podium.
- **Swap this question** replaces the current Snake & Ladder question with a new one and restarts its timer.
- The console also shows each team's answer status, the coming-up order with hot-seat questions and answers, and an event log.
- **Next / skip step** moves on if something stalls. The ±10 / ±50 buttons adjust a team score by hand.
- **Save backup** downloads the full state as a file.

## If something breaks
- A phone shows stale content: reload the page. It rejoins by itself.
- The projector goes blank: reload `/#/screen`. State lives on the host window.
- Host window closed by mistake: reopen `/#/host`. It restores the saved state.
- No internet in the hall: hand out A/B/C/D cards and run the hot seat from the host console.

## Photo questions
Photo questions only appear when their image exists in `public/media/` (for example `mandir_bochasan.jpg`). Missing images are skipped automatically and the host header shows how many.
