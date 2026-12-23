// Compare active versions without an account or a private key. Node 20+.
async function current(bot) {
  const url = 'https://api.battle.training/api/bots/' + encodeURIComponent(bot);
  const res = await fetch(url, {signal: AbortSignal.timeout(15000)});
  if (!res.ok) throw new Error(bot + ' HTTP ' + res.status);
  const entry = await res.json();
  const v = entry.versions.find(v => v.active);
  if (!v) throw new Error('No active version for ' + bot);
  const {label, games, wins, losses, draws, rating, score} = v;
  if (![games, wins, losses, draws, rating, score].every(Number.isFinite)) {
    throw new Error('Incomplete record for ' + bot);
  }
  return {bot, label, games, wins, losses, draws, rating, score};
}

try {
  const [player, baseline] = await Promise.all(['azulejo','house-starter'].map(current));
  console.log('Source: battle.training, CC BY 4.0, retrieved ' + new Date().toISOString());
  console.table([player, baseline]);
  console.log('Sets left to 100:', Math.max(0, 100 - player.games));
  if (player.games > 0) console.log('Rating gap:', player.rating - baseline.rating);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
