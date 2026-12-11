import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const POOL = '0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC';
const TARGET = '0x71264cd5fa9cf49b86b35021fd0623f5af98a031';
const client = createPublicClient({ chain: base, transport: http('https://base.drpc.org') });
const latest = await client.getBlockNumber();
let found = null;
for (let start = latest - 90n; start < latest && !found; start += 88n) {
  const end = start + 88n > latest ? latest : start + 88n;
  try {
    const logs = await client.getLogs({
      address: NVDA,
      event: { type:'event', name:'Transfer', inputs:[{name:'from',type:'address',indexed:true},{name:'to',type:'address',indexed:true},{name:'value',type:'uint256',indexed:false}] },
      fromBlock: start, toBlock: end,
    });
    const poolLc = POOL.toLowerCase();
    for (const l of logs) {
      if (l.args.to?.toLowerCase() !== poolLc && l.args.from?.toLowerCase() !== poolLc) continue;
      const tx = await client.getTransaction({ hash: l.transactionHash });
      if ((tx.to ?? '').toLowerCase() === TARGET) { found = { hash: l.transactionHash, tx }; break; }
    }
  } catch (e) { console.log('range err', String(e).slice(0, 60)); }
}
if (!found) { console.log('no TARGET tx in range'); process.exit(0); }
const { hash, tx } = found;
console.log('winner tx:', hash);
console.log('selector:', tx.input.slice(0, 10));
const words = tx.input.slice(10).match(/.{1,64}/g) || [];
words.forEach((w, i) => {
  const asAddr = '0x' + w.slice(24);
  const asNum = BigInt('0x' + w).toString();
  console.log(`  [${i}] ${w} | addr=${asAddr} | num=${asNum}`);
});
