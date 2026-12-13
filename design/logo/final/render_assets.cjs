// Renders the Raksha (kolam) icon assets from design/logo/final with sharp. Run from the repo root: node design/logo/final/render_assets.cjs
const sharp = require(require.resolve('sharp', { paths: [process.cwd()] }));
const fs = require('fs'); const path = require('path');
const fin = 'design/logo/final', res = 'android/app/src/main/res';
const svg = (n) => fs.readFileSync(path.join(fin, n));
const dens = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
(async () => {
  for (const [d, px] of Object.entries(dens)) {
    await sharp(svg('raksha-icon-rounded.svg'), { density: 600 }).resize(px, px).png().toFile(`${res}/mipmap-${d}/ic_launcher.png`);
    await sharp(svg('raksha-icon-circle.svg'), { density: 600 }).resize(px, px).png().toFile(`${res}/mipmap-${d}/ic_launcher_round.png`);
  }
  // Splash (Android 11 and older; Android 12+ shows the launcher icon itself): the round icon on the dark background.
  for (const dir of fs.readdirSync(res).filter(x => x.startsWith('drawable')).concat([])) {
    const file = path.join(res, dir, 'splash.png');
    if (!fs.existsSync(file)) continue;
    const { width, height } = await sharp(file).metadata();
    const size = Math.round(Math.min(width, height) * 0.24);
    const icon = await sharp(svg('raksha-icon-circle.svg'), { density: 600 }).resize(size, size).png().toBuffer();
    await sharp({ create: { width, height, channels: 3, background: '#020617' } })
      .composite([{ input: icon, left: Math.round((width - size) / 2), top: Math.round((height - size) / 2) }])
      .png().toFile(file + '.new');
    fs.renameSync(file + '.new', file);
  }
  // Play Store listing icon: full-bleed square (Play rounds it), no transparency.
  await sharp(svg('raksha-icon-square.svg'), { density: 600 }).resize(512, 512).flatten({ background: '#D4283A' }).png().toFile('store/play-icon-512.png');
  // Previews kept with the artwork.
  await sharp(svg('raksha-icon-rounded.svg'), { density: 600 }).resize(1024, 1024).png().toFile(`${fin}/raksha-icon-1024.png`);
  await sharp(svg('raksha-mark-red.svg'), { density: 600 }).resize(1024, 1024).png().toFile(`${fin}/raksha-mark-red-1024.png`);
  console.log('done');
})().catch(e => { console.error(e); process.exit(1); });
