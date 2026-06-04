import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatDistanceToNow, shortAddr, formatUSDC } from "./utils";
import { parseEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "payable", inputs: [{ name: "party2", type: "address" }, { name: "terms", type: "string" }, { name: "category", type: "string" }, { name: "totalStake", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "accept", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "complete", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "voidPact", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getPact", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "party1", type: "address" }, { name: "party2", type: "address" }, { name: "terms", type: "string" }, { name: "category", type: "string" }, { name: "stake", type: "uint256" }, { name: "status", type: "uint8" }, { name: "createdAt", type: "uint256" }, { name: "activatedAt", type: "uint256" }] },
  { name: "getMyPactIds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#f87171";
const STATUS = ["Pending", "Active", "Completed", "Voided"];
const STATUS_COLORS = ["#fbbf24", "#4ade80", "#818cf8", "#64748b"];
const CATEGORIES = ["Deal", "Promise", "Partnership", "Bet", "Challenge", "Other"];

function PactCard({ id, address, onRefetch }: { id: bigint; address: string; onRefetch: () => void }) {
  const { data: pact, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getPact", args: [id] });
  const { writeContract, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => { if (isSuccess) { refetch(); onRefetch(); } }, [isSuccess]);
  if (!pact) return null;
  const [party1, party2, terms, category, stake, status, createdAt] = pact as any;
  const isP1 = party1.toLowerCase() === address.toLowerCase();
  const isP2 = party2.toLowerCase() === address.toLowerCase();
  const halfStake = stake / BigInt(2);
  return (
    <div style={{ background: "#1e293b", borderRadius: 10, padding: "14px 16px", marginBottom: 10, borderLeft: `3px solid ${STATUS_COLORS[status]}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <div>
          <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 10, background: STATUS_COLORS[status] + "22", color: STATUS_COLORS[status], fontWeight: 600 }}>{STATUS[status]}</span>
          {" "}<span style={{ fontSize: 11, color: "#fbbf24" }}>{category}</span>
        </div>
        <span style={{ fontSize: 11, color: "#475569" }}>#{id.toString()}</span>
      </div>
      <div style={{ fontSize: 13, color: "#e2e8f0", marginBottom: 8 }}>{terms}</div>
      <div style={{ display: "flex", gap: 12, fontSize: 12, color: "#64748b", marginBottom: 6 }}>
        <span>Party 1: {isP1 ? <span style={{ color: ACCENT }}>You</span> : shortAddr(party1)}</span>
        <span>Party 2: {isP2 ? <span style={{ color: ACCENT }}>You</span> : shortAddr(party2)}</span>
      </div>
      {stake > 0 && <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 8 }}>Stake: {formatUSDC(stake)} USDC total</div>}
      <div style={{ fontSize: 11, color: "#475569", marginBottom: 10 }}>{formatDistanceToNow(Number(createdAt))}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {isP2 && status === 0 && (
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "accept", args: [id], value: halfStake }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "6px 14px", background: "#22c55e", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
            Accept {stake > 0 ? `(${formatUSDC(halfStake)} USDC)` : ""}
          </button>
        )}
        {(isP1 || isP2) && status === 1 && (
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "complete", args: [id] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "6px 14px", background: "#818cf8", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
            Mark Complete
          </button>
        )}
        {(isP1 || isP2) && (status === 0 || status === 1) && (
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "voidPact", args: [id] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "6px 14px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
            Void
          </button>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"pacts" | "create">("pacts");
  const [party2, setParty2] = useState("");
  const [terms, setTerms] = useState("");
  const [category, setCategory] = useState("Deal");
  const [stake, setStake] = useState("0");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: totalData } = useReadContract({ address: ADDR, abi: ABI, functionName: "total" });
  const { data: myIds, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyPactIds", query: { enabled: !!address } });

  useEffect(() => { if (isSuccess) { refetch(); setParty2(""); setTerms(""); setStake("0"); setTxHash(undefined); setTab("pacts"); } }, [isSuccess]);

  function doCreate() {
    const totalStake = parseEther(stake || "0");
    const halfStake = totalStake / BigInt(2);
    writeContract({ address: ADDR, abi: ABI, functionName: "create", args: [party2 as `0x${string}`, terms, category, totalStake], value: halfStake }, { onSuccess: h => setTxHash(h) });
  }

  const ids = (myIds as bigint[]) ?? [];

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>📜 WordPact</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{totalData?.toString() ?? "0"} pacts sealed</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {(["pacts", "create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: "#fff", fontWeight: 600, fontSize: 13 }}>
              {t === "pacts" ? "My Pacts" : "Seal Pact"}
            </button>
          ))}
        </div>

        {tab === "pacts" && (
          <div>
            {!address ? (
              <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet to see your pacts</div>
            ) : ids.length === 0 ? (
              <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>No pacts yet. Seal one with someone!</div>
            ) : (
              ids.map(id => <PactCard key={id.toString()} id={id} address={address} onRefetch={refetch} />)
            )}
          </div>
        )}

        {tab === "create" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 24 }}>Connect wallet first</div> : (
              <>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Counter-party address</div>
                  <input value={party2} onChange={e => setParty2(e.target.value)} placeholder="0x..." style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Category</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {CATEGORIES.map(c => (
                      <button key={c} onClick={() => setCategory(c)} style={{ padding: "5px 12px", borderRadius: 16, border: "none", background: category === c ? ACCENT : "#334155", color: "#fff", cursor: "pointer", fontSize: 12, fontWeight: category === c ? 700 : 400 }}>{c}</button>
                    ))}
                  </div>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Terms</div>
                  <textarea value={terms} onChange={e => setTerms(e.target.value)} placeholder="Describe the agreement in plain language..." rows={4} style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, resize: "vertical", boxSizing: "border-box" }} />
                </div>
                <div style={{ marginBottom: 18 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Total stake (USDC) — optional, each party pays half</div>
                  <input value={stake} onChange={e => setStake(e.target.value)} type="number" step="0.001" min="0" placeholder="0 = no stake" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                  {Number(stake) > 0 && <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>You send: {formatUSDC(parseEther(stake) / BigInt(2))} USDC now</div>}
                </div>
                <button onClick={doCreate} disabled={!party2 || !terms || isPending} style={{ width: "100%", padding: 12, background: party2 && terms ? ACCENT : "#334155", color: "#fff", border: "none", borderRadius: 8, cursor: party2 && terms ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Sealing..." : isSuccess ? "✅ Sealed!" : "Seal the Pact"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
