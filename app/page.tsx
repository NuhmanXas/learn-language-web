"use client";
import Image from "next/image";
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
// Simple modal for confirmation
function ConfirmModal({ open, sentence, onConfirm, onCancel }: { open: boolean; sentence: string; onConfirm: () => void; onCancel: () => void }) {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.3)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
      <div style={{ background: "#fff", padding: 32, borderRadius: 8, minWidth: 320, boxShadow: "0 2px 16px rgba(0,0,0,0.15)" }}>
        <h2 style={{ marginBottom: 16 }}>Delete Sentence</h2>
        <div style={{ marginBottom: 24 }}>Are you sure you want to delete <strong>{sentence || "this sentence"}</strong>?</div>
        <div style={{ display: "flex", gap: 16, justifyContent: "flex-end" }}>
          <button onClick={onCancel} style={{ padding: "8px 20px", borderRadius: 4, border: "1px solid #ccc", background: "#f5f5f5" }}>Cancel</button>
          <button onClick={onConfirm} style={{ padding: "8px 20px", borderRadius: 4, border: "none", background: "#ff3b30", color: "#fff" }}>Delete</button>
        </div>
      </div>
    </div>
  );
}
import { db } from "./firebase";
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  type DocumentData,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";

type Meaning = {
  enSentence: string;
  enPronunciation: string;
  siSentence: string;
};

type SentenceItem = {
  id: string;
  enSentence: string;
  enPronunciation: string;
  siSentence: string;
  meanings: Meaning[];
};

function queryCollection(limitSize?: number) {
  const base = query(collection(db, "sentences"), orderBy("createdAt", "desc"));
  return typeof limitSize === "number" ? query(base, limit(limitSize)) : base;
}

function toSentenceItems(docs: QueryDocumentSnapshot<DocumentData>[]): SentenceItem[] {
  return docs.map((d) => {
    const data = d.data() as any;
    return {
      id: d.id,
      enSentence: data?.entry?.enSentence ?? "",
      enPronunciation: data?.entry?.enPronunciation ?? "",
      siSentence: data?.entry?.siSentence ?? "",
      meanings: Array.isArray(data?.meanings)
        ? data.meanings.map((m: any) => ({
            enSentence: m?.enSentence ?? "",
            enPronunciation: m?.enPronunciation ?? "",
            siSentence: m?.siSentence ?? "",
          }))
        : [],
    };
  });
}

export default function HomePage() {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<SentenceItem[]>([]);
  const [allItems, setAllItems] = useState<SentenceItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingAll, setLoadingAll] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const lastDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);

  const PAGE_SIZE = 50;

  const loadInitial = useCallback(async () => {
    try {
      setHasMore(true);
      lastDocRef.current = null;
      const q = queryCollection(PAGE_SIZE);
      const snap = await getDocs(q);
      const docs = toSentenceItems(snap.docs);
      setItems(docs);
      setHasMore(snap.docs.length === PAGE_SIZE);
      lastDocRef.current = snap.docs.length ? snap.docs[snap.docs.length - 1] : null;
    } catch (e) {
      console.error("Failed to load sentences:", e);
      alert("Failed to load sentences. Refresh to retry.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    try {
      setLoadingMore(true);
      const cursor = lastDocRef.current;
      const base = queryCollection(PAGE_SIZE);
      const qMore = cursor ? query(base, startAfter(cursor)) : base;
      const snap = await getDocs(qMore);
      const docs = toSentenceItems(snap.docs);
      setItems((prev) => [...prev, ...docs]);
      setHasMore(snap.docs.length === PAGE_SIZE);
      lastDocRef.current = snap.docs.length ? snap.docs[snap.docs.length - 1] : lastDocRef.current;
    } catch (e) {
      console.error("Failed to load more:", e);
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore]);

  const loadTotalCount = useCallback(async () => {
    try {
      const q = query(collection(db, "sentences"));
      const snapshot = await getCountFromServer(q);
      setTotalCount(snapshot.data().count);
    } catch (e) {
      console.error("Failed to fetch total count:", e);
    }
  }, []);

  useEffect(() => {
    loadInitial().finally(() => setInitialLoading(false));
    loadTotalCount();
  }, [loadInitial, loadTotalCount]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const source = q ? (allItems.length ? allItems : items) : items;
    if (!q) return source;
    return source.filter((it) =>
      [it.enSentence, it.enPronunciation, it.siSentence]
        .some((f) => (f ?? "").toLowerCase().includes(q)) ||
      it.meanings.some((m) =>
        [m.enSentence, m.enPronunciation, m.siSentence]
          .some((f) => (f ?? "").toLowerCase().includes(q))
      )
    );
  }, [items, allItems, search]);

  const loadAllSentences = useCallback(async () => {
    try {
      setLoadingAll(true);
      const acc: SentenceItem[] = [];
      let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
      let more = true;
      while (more) {
        const base = queryCollection(PAGE_SIZE);
        let qMore: ReturnType<typeof queryCollection> = cursor ? query(base, startAfter(cursor)) : base;
        const snap = await getDocs(qMore);
        const docs = toSentenceItems(snap.docs);
        acc.push(...docs);
        more = snap.docs.length === PAGE_SIZE;
        cursor = snap.docs.length ? snap.docs[snap.docs.length - 1] : cursor;
        if (more) await Promise.resolve();
      }
      setAllItems(acc);
    } catch (e) {
      console.error("Failed to load all sentences for search:", e);
    } finally {
      setLoadingAll(false);
    }
  }, []);

  useEffect(() => {
    if (search.trim() && !loadingAll && allItems.length === 0) {
      loadAllSentences();
    }
  }, [search, loadingAll, allItems.length, loadAllSentences]);

  // Modal state for delete confirmation
  const [deleteModal, setDeleteModal] = useState<{ open: boolean; id: string | null; sentence: string }>({ open: false, id: null, sentence: "" });

  const handleDeleteClick = (id: string, enSentence: string) => {
    setDeleteModal({ open: true, id, sentence: enSentence });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModal.id) return;
    try {
      await deleteDoc(doc(db, "sentences", deleteModal.id));
      setItems((prev) => prev.filter((s) => s.id !== deleteModal.id));
      setAllItems((prev) => prev.filter((s) => s.id !== deleteModal.id));
      setTotalCount((c) => (typeof c === "number" ? Math.max(0, c - 1) : c));
    } catch (e) {
      console.error("Failed to delete:", e);
      alert("Failed to delete the sentence. Please try again.");
    } finally {
      setDeleteModal({ open: false, id: null, sentence: "" });
    }
  };

  const handleDeleteCancel = () => {
    setDeleteModal({ open: false, id: null, sentence: "" });
  };

  const onRefresh = () => {
    setRefreshing(true);
    setAllItems([]);
    Promise.all([loadInitial(), loadTotalCount()]).finally(() => setInitialLoading(false));
  };

  return (
    <main style={{ padding: "2rem", maxWidth: 800, margin: "0 auto", background: "#f8fafc", minHeight: "100vh" }}>
      <h1 style={{ fontSize: "2rem", fontWeight: 700, marginBottom: "1.5rem", color: "#222" }}>Sentences</h1>
      <div style={{
        position: "sticky",
        top: 0,
        zIndex: 10,
        background: "#f8fafc",
        paddingTop: "1.5rem",
        paddingBottom: "1.5rem",
        marginBottom: "1.5rem",
        display: "flex",
        gap: 12,
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
        alignItems: "center"
      }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search sentences..."
          style={{ padding: "0.75rem 1rem", width: "100%", fontSize: "1rem", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff" }}
        />
        {Boolean(search) && !loadingAll && (
          <button onClick={() => setSearch("")}
            style={{ padding: "0.75rem 1.25rem", borderRadius: 8, border: "none", background: "#e2e8f0", color: "#222", cursor: "pointer", fontWeight: 500 }}>
            Clear
          </button>
        )}
      </div>
      {search.trim().length > 0 && loadingAll && (
        <div style={{ marginBottom: "1rem", color: "#64748b" }}>Loading all sentences…</div>
      )}
      <div style={{ marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: 16, justifyContent: "space-between" }}>
        <span style={{ color: "#475569", fontWeight: 500 }}>
          {totalCount !== null
            ? `Showing ${filtered.length} of ${totalCount} ${totalCount === 1 ? "sentence" : "sentences"}`
            : `${filtered.length} ${filtered.length === 1 ? "sentence" : "sentences"}`}
        </span>
        <div style={{ display: "flex", gap: 12 }}>
          <button onClick={onRefresh} disabled={refreshing}
            style={{ padding: "0.75rem 1.25rem", borderRadius: 8, border: "none", background: refreshing ? "#e2e8f0" : "#2563eb", color: refreshing ? "#64748b" : "#fff", cursor: refreshing ? "not-allowed" : "pointer", fontWeight: 500, boxShadow: "0 1px 4px rgba(37,99,235,0.08)" }}>
            Refresh
          </button>
          <a href="/add-new-sentence"
            style={{
              padding: "0.75rem 1.5rem",
              borderRadius: 8,
              border: "none",
              background: "linear-gradient(90deg,#10b981 0%,#22d3ee 100%)",
              color: "#fff",
              fontWeight: 700,
              textDecoration: "none",
              cursor: "pointer",
              boxShadow: "0 1px 4px rgba(16,185,129,0.08)",
              transition: "background 0.2s",
              fontSize: "1rem",
              letterSpacing: "0.02em"
            }}
            onMouseOver={e => (e.currentTarget.style.background = 'linear-gradient(90deg,#059669 0%,#06b6d4 100%)')}
            onMouseOut={e => (e.currentTarget.style.background = 'linear-gradient(90deg,#10b981 0%,#22d3ee 100%)')}
          >
            ＋ Add New
          </a>
        </div>
      </div>
      {initialLoading ? (
        <div style={{ color: "#64748b", fontSize: "1.1rem" }}>Loading sentences…</div>
      ) : filtered.length === 0 ? (
        <div style={{ color: "#64748b", fontSize: "1.1rem" }}>No sentences found.</div>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {filtered.map((item) => (
            <li key={item.id} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, marginBottom: 20, padding: 20, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "1.15rem", fontWeight: 600, marginBottom: 6, color: "#222" }}>
                    {item.enSentence || "(No English sentence)"}
                  </div>
                  {item.enPronunciation && (
                    <div style={{ fontStyle: "italic", opacity: 0.7, marginBottom: 6, color: "#334155" }}>
                      {item.enPronunciation}
                    </div>
                  )}
                  {item.siSentence && (
                    <div style={{ fontWeight: 600, color: "#0ea5e9", marginBottom: 6 }}>
                      {item.siSentence}
                    </div>
                  )}
                </div>
                <button onClick={() => handleDeleteClick(item.id, item.enSentence)}
                  style={{ color: "#fff", background: "#ef4444", border: "none", borderRadius: 8, padding: "0.5rem 1rem", fontWeight: 500, cursor: "pointer", transition: "background 0.2s" }}
                  onMouseOver={e => (e.currentTarget.style.background = '#dc2626')}
                  onMouseOut={e => (e.currentTarget.style.background = '#ef4444')}
                >
                  Delete
                </button>
              </div>
              {item.meanings.length > 0 && (
                <details style={{ marginTop: 18 }}>
                  <summary style={{ fontWeight: 500, color: "#2563eb", cursor: "pointer" }}>Word by word ({item.meanings.length})</summary>
                  <ul style={{ listStyle: "none", padding: 0, marginTop: 10 }}>
                    {item.meanings.map((m, idx) => (
                      <li key={idx} style={{ background: "#f1f5f9", borderRadius: 8, marginBottom: 10, padding: "10px 14px" }}>
                        <div>
                          <div style={{ fontWeight: 600, color: "#222", marginBottom: 4 }}>
                            {m.enSentence}
                          </div>
                          {m.enPronunciation && (
                            <div style={{ fontStyle: "italic", opacity: 0.7, color: "#334155", marginBottom: 4 }}>
                              {m.enPronunciation}
                            </div>
                          )}
                          {m.siSentence && (
                            <div style={{ fontWeight: 600, color: "#0ea5e9" }}>
                              {m.siSentence}
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
      {hasMore && !initialLoading && (
        <button onClick={loadMore} disabled={loadingMore}
          style={{ marginTop: 16, padding: "0.75rem 1.5rem", borderRadius: 8, border: "none", background: loadingMore ? "#e2e8f0" : "#2563eb", color: loadingMore ? "#64748b" : "#fff", cursor: loadingMore ? "not-allowed" : "pointer", fontWeight: 500 }}>
          {loadingMore ? "Loading more…" : "Load more"}
        </button>
      )}
      <ConfirmModal
        open={deleteModal.open}
        sentence={deleteModal.sentence}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
      />
    </main>
  );
}

