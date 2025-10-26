"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
type Meaning = {
  id: string;
  enSentence: string;
  enPronunciation: string;
  siSentence: string;
};

export default function AddNewSentencePage() {
  const router = useRouter();
  const [enSentence, setEnSentence] = useState("");
  const [enPronunciation, setEnPronunciation] = useState("");
  const [siSentence, setSiSentence] = useState("");
  const [meanings, setMeanings] = useState<Meaning[]>([]);
  const [saving, setSaving] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const toastTimeout = useRef<NodeJS.Timeout | null>(null);

  const addMeaning = () => {
    setMeanings((prev) => [
      ...prev,
      {
        id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`,
        enSentence: "",
        enPronunciation: "",
        siSentence: "",
      },
    ]);
  };

  const updateMeaning = (id: string, patch: Partial<Meaning>) => {
    setMeanings((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const removeMeaning = (id: string) => {
    setMeanings((prev) => prev.filter((m) => m.id !== id));
  };

  const onSave = async () => {
    if (saving) return;
    try {
      setSaving(true);
      const payload = {
        entry: {
          enSentence: enSentence.trim(),
          enPronunciation: enPronunciation.trim(),
          siSentence: siSentence.trim(),
        },
        meanings: meanings.map((m) => ({
          enSentence: m.enSentence.trim(),
          enPronunciation: m.enPronunciation.trim(),
          siSentence: m.siSentence.trim(),
        })),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await addDoc(collection(db, "sentences"), payload);
      setShowToast(true);
      if (toastTimeout.current) clearTimeout(toastTimeout.current);
      toastTimeout.current = setTimeout(() => setShowToast(false), 3000);
      setEnSentence("");
      setEnPronunciation("");
      setSiSentence("");
      setMeanings([]);
    } catch (e: any) {
      console.error("Failed to save sentence:", e);
      alert("We couldn't save your data. Please check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main style={{ padding: "2rem", maxWidth: 600, margin: "0 auto", background: "#f8fafc", minHeight: "100vh", position: "relative" }}>
      {showToast && (
        <div style={{
          position: "fixed",
          top: 24,
          right: 24,
          zIndex: 9999,
          background: "#10b981",
          color: "#fff",
          padding: "1rem 2rem",
          borderRadius: 8,
          boxShadow: "0 2px 16px rgba(16,185,129,0.15)",
          fontWeight: 600,
          fontSize: "1.1rem",
          letterSpacing: "0.01em",
          transition: "opacity 0.3s",
          display: "flex",
          alignItems: "center",
          gap: 10
        }}>
          <span style={{ fontSize: "1.3rem" }}>✔</span>
          Your sentence and meanings were saved successfully.
        </div>
      )}
      <h1 style={{ fontSize: "2rem", fontWeight: 700, marginBottom: "1.5rem", color: "#222" }}>Add New Sentence</h1>
      <section style={{ background: "#fff", borderRadius: 12, padding: 20, boxShadow: "0 2px 8px rgba(0,0,0,0.04)", marginBottom: 24 }}>
        <h2 style={{ fontSize: "1.2rem", fontWeight: 600, marginBottom: 16 }}>Main Entry</h2>
        <LabeledInput label="English sentence" value={enSentence} onChange={setEnSentence} placeholder="Type the English sentence" />
        <LabeledInput label="English pronunciation" value={enPronunciation} onChange={setEnPronunciation} placeholder="Type the pronunciation" />
        <LabeledInput label="Sinhala sentence" value={siSentence} onChange={setSiSentence} placeholder="සිංහල වාක්‍යය ලියන්න" />
      </section>
      <section style={{ background: "#fff", borderRadius: 12, padding: 20, boxShadow: "0 2px 8px rgba(0,0,0,0.04)", marginBottom: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ fontSize: "1.2rem", fontWeight: 600 }}>Word meanings</h2>
          <button type="button" onClick={addMeaning} style={{ padding: "0.5rem 1rem", borderRadius: 8, background: "#10b981", color: "#fff", fontWeight: 600, border: "none", cursor: "pointer" }}>＋ Add meaning</button>
        </div>
        {meanings.length === 0 && (
          <div style={{ opacity: 0.7, marginBottom: 8 }}>No meanings yet. Tap "Add meaning" to create one.</div>
        )}
        {meanings.map((m, idx) => (
          <div key={m.id} style={{ background: "#f1f5f9", borderRadius: 8, padding: "14px 12px", marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontWeight: 600 }}>Meaning {idx + 1}</span>
              <button type="button" onClick={() => removeMeaning(m.id)} style={{ background: "none", border: "none", color: "#ef4444", fontWeight: 500, cursor: "pointer" }}>Remove</button>
            </div>
            <LabeledInput label="English word" value={m.enSentence} onChange={t => updateMeaning(m.id, { enSentence: t })} placeholder="Type the English word" />
            <LabeledInput label="English pronunciation" value={m.enPronunciation} onChange={t => updateMeaning(m.id, { enPronunciation: t })} placeholder="Type the pronunciation" />
            <LabeledInput label="Sinhala word" value={m.siSentence} onChange={t => updateMeaning(m.id, { siSentence: t })} placeholder="සිංහල වචනය ලියන්න" />
          </div>
        ))}
      </section>
      <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
        <button type="button" onClick={() => router.back()} style={{ padding: "0.75rem 1.5rem", borderRadius: 8, background: "#e2e8f0", color: "#222", fontWeight: 600, border: "none", cursor: "pointer", boxShadow: "0 1px 4px rgba(37,99,235,0.04)", fontSize: "1rem" }}>
          ← Back
        </button>
        <button type="button" onClick={onSave} disabled={saving} style={{ padding: "0.75rem 1.5rem", borderRadius: 8, background: saving ? "#e2e8f0" : "#2563eb", color: saving ? "#64748b" : "#fff", fontWeight: 600, border: "none", cursor: saving ? "not-allowed" : "pointer", boxShadow: "0 1px 4px rgba(37,99,235,0.08)", fontSize: "1rem" }}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </main>
  );
}

function LabeledInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (text: string) => void; placeholder?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={{ display: "block", fontWeight: 500, marginBottom: 4 }}>{label}</label>
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ width: "100%", padding: "0.5rem 0.75rem", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff", fontSize: "1rem" }}
      />
    </div>
  );
}
