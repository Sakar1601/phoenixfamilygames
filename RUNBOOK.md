# Phoenix Family Games: gamemaster runbook

## Start it (hall network, no internet needed)
On the gamemaster laptop:

    npm install
    npm run show

Then open `http://localhost:5173/#/host` and enter the PIN (default 3112, or set `VITE_HOST_PIN`).
All devices must be on the same Wi-Fi. If a laptop or iPad cannot open the address, allow incoming connections for Node in the firewall, and check the Wi-Fi does not isolate guests from each other.

| Device | Address |
| --- | --- |
| Gamemaster | `/#/host` |
| Projector | press **Open projector** on the console (Tonight or Screens page), drag it across, click it once for full screen (the projector plays no sound) |
| Six team laptops or iPads | the address shown on the console, ending in `/#/team`, then tap the team. iPads work upright or sideways; set Auto-Lock to Never |

If `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` are set, the screens talk over Supabase instead and can be anywhere.

## Before a game
The console has five pages: **Tonight** (three setup steps and Start), **Teams** (who is playing, scores), **Screens** (projector and join address), **Sound**, and **Settings** (rounds, answer time, reset).

## Running Kaun Banega Knowledgepati
Start with `npm run show` (phones can only join when the server is open to the Wi-Fi). Connect this computer to the hall speakers: all sound comes from the console only.

Press the big button at the bottom to move on. A turn is: spin the wheel, call up the team, show the question, show options, lock, reveal.

**Bonus rounds** come after rounds 3 and 6: show the QR code, wait for players to join, start the question (30 seconds), reveal, add the points. Phones must be on the same Wi-Fi as this computer. If phones do not work, press **Skip bonus round**.

A right bonus answer scores 50 to 100 percent, more the faster it is. A wrong or missing answer scores 0. The team's score is the average of its players, worth up to 1,000 points.

**Sound:** the intro clip plays from YouTube (needs internet, otherwise a built-in fanfare plays). On the Sound page you can use your own file for any cue. Click the console once before the game so the browser allows sound.

## When something goes wrong
- **Pressed the wrong thing:** Undo, or Cmd/Ctrl+Z. It gives back points, time and lifelines.
- **Bad question:** Swap question.
- **A team device dies:** click their answer on the console, then press the lock button. Any device can open that team again.
- **Console refreshed or closed:** open it again in the same browser. The game is where it was, with the clock paused.
- **Need a minute:** Hold screens. P pauses the clock.
- **Which device is which:** Teams page, Adjust, then Flash its screen.
- **Wrong score or lifeline:** Teams page, Adjust.

## Music
All sound plays from the console computer, so connect it to the speakers and test in the hall before guests arrive.
During a game the quiz music and sounds play by themselves. Between games your background music plays; choose it on the console's Sound page: **BAPS lofi** (YouTube, needs internet), **Raga Yaman** (built in) or **My files**.

## Questions
`src/data/questions.json` and `src/data/hotseat-extra.json`. Satsang and Mandirs answers are marked "Needs reviewer check". The console shows a note on each until `status` is changed.

## Earlier games
Snake & Ladder, the five-question hot seat and rapid fire are still at `/#/classic/host` (also `/classic/screen`, `/classic/team/<name>`, `/classic/play` for phones).

## Game 2: The Big Guess

Four rounds: Kirtan, Mandir, Prasang, Country. Everyone plays on their own phone; team laptops and iPads are not used.

**Before the evening** (console, "Game content")
1. Clips, photos and pictures for all four rounds are already in `public/media` (sources in `public/media/CREDITS.txt`). That folder is not in git: copy it along if you move the project to another computer.
2. Press Play on each kirtan and check that it is the right song and that the opening can be guessed.
3. Check every question with someone who knows.
4. To change a file or a question, use "Game content". Files chosen there are kept only in that browser.

**Playing**
1. Run `npm run show` so phones can connect, and put every phone on the same Wi-Fi.
2. On "Tonight", choose The Big Guess and press Start, then show the QR code.
3. For each question: Show question, players answer, Reveal. It closes by itself when the time ends or every phone has answered.
4. A mandir shows one quarter, then a second quarter half way through.
5. If the console page is reloaded, the clock comes back paused. Press Resume.

**Points**: a right answer is worth 50% to 100% by speed, a wrong or missing one 0%. A team gets the average of its players, out of 500.

**Settings**: questions in a round (5) and time for a question (20 seconds; kirtans get half as long again).

## Game 3: Akshardham Yatra

Snakes and ladders. Choose **Akshardham Yatra** under Tonight's games, then Start. Turns per team (default 6) and time to answer (default 45 seconds) are under Change length.

Each turn: the team presses **Roll the dice** on their laptop (you can roll for them), the token walks, and then:

- **Ordinary tile:** a question. Read it, press Space to show the options and start the clock. The team chooses and locks. Reveal.
- **Ladder:** the team climbs first, then gets a question at the top.
- **Snake:** the team takes the punishment and slides down. No question.

A right answer is 100 points and reaching 100 (Akshardham) is 500 more. The game ends when a team reaches Akshardham or every team has had its turns. **Finish the game now** ends it early. Snakes only take points won in this game, so earlier games are safe.

| Snake | Head to tail | What happens |
|---|---|---|
| Maya | 99 to 78 | Lose 300 points |
| Maan | 87 to 57 | Half the team's Yatra points are shared among the others |
| Kusang | 66 to 48 | One member answers the next question alone (you enforce this) |
| Lobh | 56 to 35 | Give 200 points to the team with the least |
| Krodh | 44 to 17 | Lose 200 points |
| Irshya | 38 to 2 | Gift 100 points to a team of their choice |
| Aalas | 27 to 5 | Miss the next turn |

Ladders: Seva 4 to 25, Niyam 13 to 46, Katha 33 to 49, Bhakti 42 to 63, Das-bhav 50 to 69, Samp 62 to 81, Nishtha 74 to 92.

Questions come from the Satsang, Mandirs and Scriptures questions in `src/data/questions.json`, plus `src/data/yatra.json`. To add a picture question, put the picture in `public/yatra/` and add an entry to `yatra.json` like the sample there. The console warns you when an answer has not been checked by a reviewer.

## Last stretch games (if time allows)

Four short games on the console, in any order. Scores add to the evening total. All sound comes from the console computer. Start with `npm run show`.

**Before the evening**
1. Guess the Link and Guess the Category: have a satsang reviewer read the puzzles (`src/data/link.json`, `src/data/category.json`).
2. Top 5 Answers: **the answers shipped are samples, not a survey.** Ask 20 to 30 members each question, then on "Game content" paste the replies (one on each line), press Count the replies, check, and press Save answers. Answers are saved only in that browser on that computer.
3. Memory Challenge: paper and a pen for each of the six teams, and one volunteer to check papers.
4. Play one round of each on the real iPads and projector.

**Guess the Link / Guess the Category** (5 puzzles, about 6 to 8 minutes each)
- Clues open one at a time, 8 seconds apart. Team laptops or iPads show four choices.
- Each team locks **once**. Talk first, then lock.
- Link: 400, 300, 200, 100 points by how many pictures are showing. Category: 500, 400, 300, 200, 100.
- The first right team gets 100 extra. A wrong lock takes away 100 (a score never goes below 0), so blind guessing does not pay.

**Top 5 Answers** (6 questions, 30 seconds a turn)
- The playing team types one answer at a time. An exact match opens by itself. Anything else stops the clock and the gamemaster chooses the matching answer or a strike.
- Answers are worth 500, 400, 300, 200, 100. Three wrong ones end the turn, and the next team gets one guess to steal.
- With 6 questions and 6 teams, every team plays once.

**Memory Challenge** (about 10 minutes)
- Round 1: 20 pictures for 30 seconds, then 60 seconds to write.
- Round 2: the same pictures again, mixed up, with three missing. Teams write the three missing ones.
- A volunteer checks each paper; enter the number right and wrong on the console. +50 each right, −50 each wrong.

**Settings**: number of puzzles and questions, seconds between clues, turn time, look time and write time.

## End of the evening

After the last game, on "Tonight" press **Show tonight's final standings**. The projector shows the podium with every game added together, and each team screen shows its place. Press it again to hide it.
