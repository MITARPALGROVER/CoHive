import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, CheckCircle2, GraduationCap, ShieldCheck, Trash2, Users } from "lucide-react";
import api, { readableError } from "../../lib/api.js";
import Button from "../ui/Button.jsx";

export default function AdminPanel({ user, onOpenChannel }) {
  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [allGroups, setAllGroups] = useState([]);
  const [activeTab, setActiveTab] = useState(user?.role === "admin" ? "teachers" : "students");
  const [editingTeacherId, setEditingTeacherId] = useState(null);
  const [selectedSlugs, setSelectedSlugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.role === "admin";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const requests = [
        api.get("/admin/stats"),
        api.get("/admin/students"),
        api.get("/admin/classes"),
        isAdmin ? api.get("/admin/teachers") : Promise.resolve({ data: { teachers: [] } }),
        isAdmin ? api.get("/admin/groups") : api.get("/channels"),
      ];

      const [statsRes, studentsRes, classesRes, teachersRes, groupsRes] = await Promise.all(requests);
      setStats(statsRes.data.stats);
      setStudents(studentsRes.data.students || []);
      setClasses(classesRes.data.classes || []);
      setTeachers(teachersRes.data.teachers || []);
      setAllGroups(groupsRes.data.channels || []);
      setError("");
    } catch (err) {
      setError(readableError(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleVerifyTeacher(teacherId) {
    try {
      await api.put(`/admin/teachers/${teacherId}/verify`, { isVerified: true });
      await loadData();
    } catch (err) {
      setError(readableError(err));
    }
  }

  async function handleDeleteTeacher(teacherId) {
    try {
      await api.delete(`/admin/teachers/${teacherId}`);
      setTeachers((prev) => prev.filter((t) => t._id !== teacherId));
    } catch (err) {
      setError(readableError(err));
    }
  }

  async function handleSaveAssignments(teacherId) {
    setSaving(true);
    try {
      await api.put(`/admin/teachers/${teacherId}/assign`, { channelSlugs: selectedSlugs });
      setEditingTeacherId(null);
      await loadData();
    } catch (err) {
      setError(readableError(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleChangeStudentClass(studentId, classId) {
    try {
      await api.put(`/admin/students/${studentId}`, { classId });
      await loadData();
    } catch (err) {
      setError(readableError(err));
    }
  }

  async function handleDeleteStudent(id) {
    if (!isAdmin) return;
    try {
      await api.delete(`/admin/students/${id}`);
      setStudents((prev) => prev.filter((s) => s._id !== id));
    } catch (err) {
      setError(readableError(err));
    }
  }

  const subjectChannels = allGroups.filter((g) => g.kind === "subject");
  const globalChannels = allGroups.filter((g) => g.kind === "global");

  return (
    <section className="messages-scroll-area" aria-label="Campus Dashboard" style={{ padding: "20px" }}>
      {error && (
        <div className="alert-banner error" style={{ marginBottom: "14px" }}>
          <span>{error}</span>
        </div>
      )}

      {stats && isAdmin && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(125px, 1fr))",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          {[
            { label: "Students", value: stats.students },
            { label: "Verified Teachers", value: stats.teachers },
            { label: "Pending Teachers", value: stats.pendingTeachers },
            { label: "Classes (G22–G26)", value: stats.classes },
            { label: "Total Groups", value: stats.channels },
            { label: "Messages", value: stats.messages },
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

      <div style={{ display: "flex", gap: "8px", marginBottom: "16px", flexWrap: "wrap" }}>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab("teachers")}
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
              background: activeTab === "teachers" ? "rgba(79,70,229,0.28)" : "rgba(255,255,255,0.04)",
              color: activeTab === "teachers" ? "#fff" : "#8c89a3",
            }}
          >
            <GraduationCap size={14} />
            <span>Teachers ({teachers.length})</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab("students")}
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
            background: activeTab === "students" ? "rgba(79,70,229,0.28)" : "rgba(255,255,255,0.04)",
            color: activeTab === "students" ? "#fff" : "#8c89a3",
          }}
        >
          <Users size={14} />
          <span>{isAdmin ? `All Students (${students.length})` : `My Class Students (${students.length})`}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("groups")}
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
            background: activeTab === "groups" ? "rgba(79,70,229,0.28)" : "rgba(255,255,255,0.04)",
            color: activeTab === "groups" ? "#fff" : "#8c89a3",
          }}
        >
          <BookOpen size={14} />
          <span>{isAdmin ? `All Groups (${allGroups.length})` : `My Assigned Groups (${allGroups.length})`}</span>
        </button>
      </div>

      {loading ? (
        <p style={{ color: "#8c89a3" }}>Loading dashboard...</p>
      ) : activeTab === "teachers" && isAdmin ? (
        <div style={{ display: "grid", gap: "12px" }}>
          {teachers.map((t) => {
            const isEditing = editingTeacherId === t._id;
            return (
              <div
                key={t._id}
                style={{
                  background: "var(--cc-surface, #181728)",
                  border: t.isVerified
                    ? "1px solid rgba(255,255,255,0.08)"
                    : "1px solid rgba(251,191,36,0.35)",
                  borderRadius: "12px",
                  padding: "14px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  <div>
                    <strong>{t.name}</strong>{" "}
                    <span style={{ fontSize: "12px", color: "#c3c0ff" }}>({t.rollNumber})</span>
                    <span
                      style={{
                        marginLeft: "8px",
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: "999px",
                        background: t.isVerified ? "rgba(52,211,153,0.15)" : "rgba(251,191,36,0.15)",
                        color: t.isVerified ? "#34d399" : "#fbbf24",
                      }}
                    >
                      {t.isVerified ? "Verified" : "Pending Verification"}
                    </span>
                    <div style={{ fontSize: "12px", color: "#8c89a3", marginTop: "4px" }}>
                      {t.email} · Assigned Rooms:{" "}
                      {(t.assignedChannelSlugs || []).length > 0
                        ? t.assignedChannelSlugs.join(", ")
                        : "None"}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    {!t.isVerified && (
                      <Button variant="primary" icon={ShieldCheck} onClick={() => handleVerifyTeacher(t._id)}>
                        Verify
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      onClick={() => {
                        if (isEditing) {
                          setEditingTeacherId(null);
                        } else {
                          setEditingTeacherId(t._id);
                          setSelectedSlugs(t.assignedChannelSlugs || []);
                        }
                      }}
                    >
                      {isEditing ? "Cancel" : "Assign Subjects & Classes"}
                    </Button>
                    <button
                      type="button"
                      className="action-bar-btn danger"
                      onClick={() => handleDeleteTeacher(t._id)}
                      title="Remove teacher"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                    <div style={{ fontSize: "12px", color: "#c7c4d8", marginBottom: "8px", fontWeight: 600 }}>
                      Select class-subject groups for {t.name}:
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
                        gap: "6px",
                        marginBottom: "12px",
                      }}
                    >
                      {subjectChannels.map((ch) => {
                        const checked = selectedSlugs.includes(ch.slug);
                        return (
                          <label
                            key={ch.slug}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              padding: "6px 8px",
                              borderRadius: "8px",
                              background: checked ? "rgba(79,70,229,0.22)" : "rgba(255,255,255,0.03)",
                              border: "1px solid rgba(255,255,255,0.08)",
                              fontSize: "12px",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedSlugs((prev) => [...prev, ch.slug]);
                                } else {
                                  setSelectedSlugs((prev) => prev.filter((s) => s !== ch.slug));
                                }
                              }}
                            />
                            <span>{ch.name}</span>
                          </label>
                        );
                      })}
                    </div>
                    <Button
                      variant="primary"
                      icon={CheckCircle2}
                      loading={saving}
                      onClick={() => handleSaveAssignments(t._id)}
                    >
                      Save Assignments
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : activeTab === "students" ? (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid rgba(255,255,255,0.1)", color: "#8c89a3" }}>
                <th style={{ padding: "8px" }}>Real Name</th>
                <th style={{ padding: "8px" }}>Roll No</th>
                <th style={{ padding: "8px" }}>Anonymous Alias</th>
                <th style={{ padding: "8px" }}>Class</th>
                <th style={{ padding: "8px" }}>Email</th>
                {isAdmin && <th style={{ padding: "8px" }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s._id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                  <td style={{ padding: "8px", fontWeight: 600 }}>{s.name}</td>
                  <td style={{ padding: "8px", fontFamily: "monospace" }}>{s.rollNumber}</td>
                  <td style={{ padding: "8px", color: "#c3c0ff" }}>{s.anonymousName}</td>
                  <td style={{ padding: "8px" }}>
                    {isAdmin ? (
                      <select
                        value={s.classRef?._id || ""}
                        onChange={(e) => handleChangeStudentClass(s._id, e.target.value)}
                        style={{
                          padding: "4px 6px",
                          borderRadius: "6px",
                          background: "#131220",
                          color: "#fff",
                          border: "1px solid rgba(255,255,255,0.12)",
                          fontSize: "12px",
                        }}
                      >
                        {classes.map((c) => (
                          <option key={c._id} value={c._id}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                    ) : (
                      s.classRef?.code || s.group
                    )}
                  </td>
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
      ) : (
        <div style={{ display: "grid", gap: "18px" }}>
          {globalChannels.length > 0 && (
            <div>
              <h3 style={{ margin: "0 0 10px 0", fontSize: "14px", color: "#c3c0ff" }}>Global Groups</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "10px" }}>
                {globalChannels.map((ch) => (
                  <button
                    key={ch.slug}
                    type="button"
                    onClick={() => onOpenChannel?.(ch.slug)}
                    style={{
                      textAlign: "left",
                      padding: "12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.08)",
                      background: "var(--cc-surface, #181728)",
                      color: "#fff",
                      cursor: "pointer",
                    }}
                  >
                    <strong>#{ch.name}</strong>
                    <div style={{ fontSize: "12px", color: "#8c89a3", marginTop: "4px" }}>{ch.description}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 style={{ margin: "0 0 10px 0", fontSize: "14px", color: "#c3c0ff" }}>
              Class Subject Groups
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "10px" }}>
              {subjectChannels.map((ch) => (
                <button
                  key={ch.slug}
                  type="button"
                  onClick={() => onOpenChannel?.(ch.slug)}
                  style={{
                    textAlign: "left",
                    padding: "12px",
                    borderRadius: "10px",
                    border: "1px solid rgba(255,255,255,0.08)",
                    background: "var(--cc-surface, #181728)",
                    color: "#fff",
                    cursor: "pointer",
                  }}
                >
                  <strong>{ch.name}</strong>
                  <div style={{ fontSize: "12px", color: "#8c89a3", marginTop: "4px" }}>{ch.description}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
