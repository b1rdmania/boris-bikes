# Grand Theft Velo

A satirical spin-off of [Boris Bikes](https://github.com/terminum-labs/boris-bikes) by Terminum Labs. You are on a dockless e-bike. Ride past somebody on their phone, press `E`, and get it to a dodgy shop before Find My does. The bike charges you the whole time.

London and nearly everything in it is their work, under the same MIT licence. Do not steal phones.

- `npm ci && npm run dev`, then http://localhost:5199
- `docker build -t grand-theft-velo . && docker run -p 8080:8080 grand-theft-velo`
- What is ours: `src/velo/` (phones, owners, shop, police) and `src/citrus/` (the bike and the joust)
- Tests: `node --test tools/velo-test.mjs tools/citrus-test.mjs tools/joust-test.mjs`, then `node tools/velo-play.mjs`, `node tools/citrus-play.mjs citrus` and `node tools/citrus-play.mjs joust`, which need a graphics card
- Everybody rides alone. Robbing people whom others can see too has not been worked out.
