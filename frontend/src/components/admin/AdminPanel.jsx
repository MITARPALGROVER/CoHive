import React, { useCallback, useEffect, useState } from "react";
import { GraduationCap, Trash2, Users } from "lucide-react";
import api, { readableError } from "../../lib/api.js";

export default function AdminPanel({ user }) {
  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [activeTab, setActiveTab] = useState("students");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isAdmin = user?.role === "admin";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, studentsRes, teachersRes, classesRes] = await Promise.all([
        api.get("/admin/stats"),
        api.get("/admin/students"),
        api.get("/admin/teachers"),
        api.get("/admin/classes"),
      ]);
      setStats(statsRes.data.stats);
      setStudents(studentsRes.data.students || []);
      setTeachers(teachersRes.data.teachers || []);
      setClasses(classesRes.data.classes || []);
      setError("");
    } catch (err) {
      setError(readableError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleDeleteStudent(id) {
    if (!isAdmin) return;
    try {
      await api.delete(`/admin/students/${id}`);
      setStudents((prev) => prev.filter((s) => s._id !== id));
    } catch (err) {
      setError(readableError(err));
    }
  }

  return (
    <section className="messages-scroll-area" aria-label="Admin and Faculty Panel" style={{ padding: "20px" }}>
      {error && (
        <div className="alert-banner error" style={{ marginBottom: "14px" }}>
          <span>{error}</span>
        </div>
      )}

      {stats && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          {[
            { label: "Students", value: stats.students },
            { label: "Teachers", value: stats.teachers },
            { label: "Classes", value: stats.classes },
            { label: "Subjects", value: stats.subjects },
            { label: "Messages", value: stats.messages },
            { label: "Posts", value: stats.posts },
            { label: "Polls", value: stats.polls },
          ].map((card) => (
            <div
              key={card.label}
              style={{
                background: "var(--cc-surface, #181728)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "12px",
                padding: "12px 14px",
              }}
            >
              <div style={{ fontSize: "11px", color: "var(--cc-text-muted, #8c89a3)" }}>{card.label}</div>
              <div style={{ fontSize: "22px", fontWeight: 700, color: "#c3c0ff", marginTop: "2px" }}>
                {card.value}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
        {[
          { id: "students", label: `Students (${students.length})`, icon: Users },
          { id: "teachers", label: `Teachers (${teachers.length})`, icon: GraduationCap },
          { id: "classes", label: `Classes (${classes.length})`, icon: Users },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 12px",
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                border: "1px solid rgba(255,255,255,0.1)",
                background: active ? "rgba(79,70,229,0.28)" : "rgba(255,255,255,0.04)",
                color: active ? "#fff" : "var(--cc-text-muted, #8c89a3)",
              }}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <p style={{ color: "var(--cc-text-muted, #8c89a3)" }}>Loading campus directory...</p>
      ) : activeTab === "students" ? (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid rgba(255,255,255,0.1)", color: "#8c89a3" }}>
                <th style={{ padding: "8px" }}>Name</th>
                <th style={{ padding: "8px" }}>Roll No</th>
                <th style={{ padding: "8px" }}>Alias</th>
                <th style={{ padding: "8px" }}>Class</th>
                <th style={{ padding: "8px" }}>Email</th>
                {isAdmin && <th style={{ padding: "8px" }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s._id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                  <td style={{ padding: "8px" }}>{s.name}</td>
                  <td style={{ padding: "8px", fontFamily: "monospace" }}>{s.rollNumber}</td>
                  <td style={{ padding: "8px", color: "#c3c0ff" }}>{s.anonymousName}</td>
                  <td style={{ padding: "8px" }}>{s.classRef?.code || s.group}</td>
                  <td style={{ padding: "8px", color: "#8c89a3" }}>{s.email}</td>
                  {isAdmin && (
                    <td style={{ padding: "8px" }}>
                      <button
                        type="button"
                        className="action-bar-btn danger"
                        onClick={() => handleDeleteStudent(s._id)}
                        title="Remove student"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : activeTab === "teachers" ? (
        <div style={{ display: "grid", gap: "10px" }}>
          {teachers.map((t) => (
            <div
              key={t._id}
              style={{
                background: "var(--cc-surface, #181728)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "10px",
                padding: "12px 14px",
              }}
            >
              <strong>{t.name}</strong>{" "}
              <span style={{ fontSize: "12px", color: "#c3c0ff" }}>({t.rollNumber})</span>
              <div style={{ fontSize: "12px", color: "#8c89a3", marginTop: "4px" }}>
                Subjects: {(t.subjectRefs || []).map((s) => s.code).join(", ") || "None"} · Classes:{" "}
                {(t.assignedClassRefs || []).map((c) => c.code).join(", ") || "None"}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gap: "10px" }}>
          {classes.map((c) => (
            <div
              key={c._id}
              style={{
                background: "var(--cc-surface, #181728)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "10px",
                padding: "12px 14px",
              }}
            >
              <strong>{c.name}</strong>{" "}
              <span style={{ fontSize: "12px", color: "#c3c0ff" }}>({c.code})</span>
              <div style={{ fontSize: "12px", color: "#8c89a3", marginTop: "2px" }}>
                {c.department} · Semester {c.semester}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
