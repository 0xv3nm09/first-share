import { parseTransaction } from 'viem';
import { readFileSync } from 'node:fs';
const d = JSON.parse(readFileSync('/tmp/o1-order2.json', 'utf8'));
const unsigned = d.transactions[0].unsigned;
console.log('unsigned len:', unsigned.length);
try {
  const tx = parseTransaction(unsigned);
  for (const [k, v] of Object.entries(tx)) {
    const sv = typeof v === 'bigint' ? v.toString() : JSON.stringify(v);
    console.log(`  ${k}: ${sv.slice(0, 120)}`);
  }
} catch (e) {
  console.log('parseTransaction failed:', String(e).slice(0, 200));
  // raw fallback: hand-decode the RLP list
  const raw = unsigned.slice(4); // strip 0x02
  console.log('raw after type byte:', raw.slice(0, 100));
}
