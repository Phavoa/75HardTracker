"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bell, Camera, Trash2 } from "lucide-react";
import { motion } from "framer-motion";

const DAYS_TOTAL = 75;
const STORAGE_KEY = "75hard_v2";

type Checks = {
  read: boolean;
  jog: boolean;
  gym: boolean;
  water: boolean;
  diet: boolean;
  noAlcohol: boolean;
  photo: boolean;
};

type DayEntry = {
  date: string | null;
  checks: Checks;
  done: boolean;
  photo?: string | null;
  reminderSent?: boolean;
};

type State = {
  startDate: string;
  days: DayEntry[];
};

function emptyChecks(): Checks {
  return {
    read: false,
    jog: false,
    gym: false,
    water: false,
    diet: false,
    noAlcohol: false,
    photo: false,
  };
}

function makeInitial(): { startDate: string; days: DayEntry[] } {
  const d = Array.from({ length: DAYS_TOTAL }).map(() => ({
    date: null,
    checks: emptyChecks(),
    done: false,
  }));
  return { startDate: new Date().toISOString().slice(0, 10), days: d };
}

export default function Tracker() {
  const [state, setState] = useState<State>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : makeInitial();
    } catch (e) {
      return makeInitial();
    }
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraOn, setCameraOn] = useState(false);

  // initialize today's slot if not set
  useEffect(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const hasToday = state.days.some((d) => d.date === todayKey);
    if (!hasToday) {
      const firstNull = state.days.findIndex((d) => d.date === null);
      if (firstNull !== -1) {
        const days = [...state.days];
        days[firstNull].date = todayKey;
        setState((s) => save({ ...s, days }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function save(next: State) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  function todayIndex() {
    const key = new Date().toISOString().slice(0, 10);
    return state.days.findIndex((d) => d.date === key);
  }

  function toggle(index: number, key: keyof Checks) {
    const days = [...state.days];
    days[index] = {
      ...days[index],
      checks: { ...days[index].checks, [key]: !days[index].checks[key] },
    };
    days[index].done = Object.values(days[index].checks).every(Boolean);
    setState((s) => save({ ...s, days }));
  }

  function handleFile(index: number, file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const data = reader.result as string;
      const days = [...state.days];
      days[index] = {
        ...days[index],
        photo: data,
        checks: { ...days[index].checks, photo: true },
      };
      days[index].done = Object.values(days[index].checks).every(Boolean);
      setState((s) => save({ ...s, days }));
    };
    reader.readAsDataURL(file);
  }

  async function startCamera() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            videoRef.current.play();
          }
        };
      }
      setCameraOn(true);
    } catch (e) {
      alert("Camera permission denied or camera not available");
    }
  }

  function stopCamera() {
    const v = videoRef.current;
    if (v && v.srcObject) {
      const t = (v.srcObject as MediaStream).getTracks();
      t.forEach((x) => x.stop());
      v.srcObject = null;
    }
    setCameraOn(false);
  }

  function capture(index: number) {
    const v = videoRef.current;
    if (!v || !v.videoWidth || !v.videoHeight) {
      alert("Camera not ready. Please wait for the video to load.");
      return;
    }
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (!ctx) {
      alert("Canvas context not available");
      return;
    }
    ctx.drawImage(v, 0, 0, c.width, c.height);
    const data = c.toDataURL("image/png");
    const days = [...state.days];
    days[index] = {
      ...days[index],
      photo: data,
      checks: { ...days[index].checks, photo: true },
    };
    days[index].done = Object.values(days[index].checks).every(Boolean);
    setState((s) => save({ ...s, days }));
    stopCamera();
  }

  function resetAll() {
    if (!confirm("Reset progress and start from Day 1?")) return;
    const fresh = makeInitial();
    setState(save(fresh));
  }

  // simple alarm
  function playAlarm() {
    try {
      const ctx = new (window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g);
      g.connect(ctx.destination);
      o.frequency.value = 880;
      g.gain.value = 0.05;
      o.start();
      setTimeout(() => {
        o.stop();
        ctx.close();
      }, 900);
    } catch (e) {
      // ignore
    }
  }

  // reminders & midnight check
  useEffect(() => {
    const id = setInterval(() => {
      const now = new Date();
      const key = now.toISOString().slice(0, 10);
      const idx = state.days.findIndex((d) => d.date === key);
      if (idx === -1) return;
      const day = state.days[idx];
      if (!day.done && !day.reminderSent && now.getHours() >= 20) {
        if (Notification.permission === "granted")
          new Notification("75 Hard Reminder", {
            body: "Please complete your routine for today.",
          });
        playAlarm();
        const days = [...state.days];
        days[idx] = { ...days[idx], reminderSent: true };
        setState((s) => save({ ...s, days }));
      }

      if (now.getHours() === 0 && now.getMinutes() === 10) {
        const y = new Date(now.getTime() - 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10);
        const yIdx = state.days.findIndex((d) => d.date === y);
        if (yIdx !== -1 && !state.days[yIdx].done) {
          if (Notification.permission === "granted")
            new Notification("75 Hard", {
              body: "You missed yesterday — progress reset.",
            });
          playAlarm();
          setState(save(makeInitial()));
        }
      }
    }, 60_000);
    return () => clearInterval(id);
  }, [state]);

  // celebrate when all 75 days done
  useEffect(() => {
    const all = state.days.every((d) => d.done && d.date);
    if (all) {
      playAlarm();
      alert("Congratulations — you completed 75 Hard!");
    }
  }, [state.days]);

  const tIdx = todayIndex();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-medium text-gray-900">
              {"Today's"} Checklist
            </h2>
            <p className="text-sm text-gray-600">
              Complete all checks to mark the day as done.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                Notification.requestPermission();
                alert("Notification permission requested.");
              }}
              className="px-3 py-2 rounded bg-slate-100 hover:bg-slate-200 text-gray-700"
            >
              <Bell size={16} />
            </button>
            <button
              onClick={() => resetAll()}
              className="px-3 py-2 rounded bg-red-600 text-white hover:opacity-95"
            >
              <Trash2 size={14} /> Reset
            </button>
          </div>
        </div>

        <div className="bg-neutral-50 rounded-2xl p-4 shadow">
          {tIdx === -1 ? (
            <div className="p-6 text-sm text-gray-600">
              {" Today's"} slot not initialized — reload to create it.
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(state.days[tIdx].checks).map(([k, v]) => (
                  <label
                    key={k}
                    className="flex items-center gap-3 p-3 bg-white rounded shadow-sm"
                  >
                    <input
                      type="checkbox"
                      checked={v as boolean}
                      onChange={() => toggle(tIdx, k as keyof Checks)}
                    />
                    <span className="capitalize text-sm text-gray-700">
                      {labelFor(k)}
                    </span>
                  </label>
                ))}
              </div>

              <div className="mt-4">
                <h3 className="font-medium text-gray-900">Photo</h3>
                <div className="mt-2 flex gap-3 items-start">
                  <div>
                    {state.days[tIdx].photo ? (
                      <img
                        src={state.days[tIdx].photo as string}
                        className="w-40 h-40 object-cover rounded-lg shadow"
                      />
                    ) : (
                      <div className="w-40 h-40 bg-white rounded-lg flex items-center justify-center">
                        No Photo
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFile(tIdx, e.target.files?.[0])}
                    />
                    {cameraOn ? (
                      <div>
                        <video
                          ref={videoRef}
                          className="w-48 h-36 rounded bg-black"
                          autoPlay
                        />
                        <div className="mt-2 flex gap-2">
                          <button
                            onClick={() => capture(tIdx)}
                            className="px-3 py-1 rounded bg-green-600 text-white"
                          >
                            Capture
                          </button>
                          <button
                            onClick={() => stopCamera()}
                            className="px-3 py-1 rounded bg-slate-200"
                          >
                            Stop
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => startCamera()}
                        className="px-3 py-1 rounded bg-blue-600 text-white flex items-center gap-2"
                      >
                        <Camera size={14} /> Use Camera
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 text-sm text-gray-700">
                  Status:{" "}
                  <strong>
                    {state.days[tIdx].done ? "Complete" : "Incomplete"}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6">
          <h3 className="text-lg font-medium text-gray-900">
            Progress Overview
          </h3>
          <div className="grid grid-cols-6 gap-2 mt-3">
            {state.days.map((d, i) => (
              <div
                key={i}
                className={`p-2 rounded ${
                  d.done && d.date
                    ? "bg-emerald-100"
                    : d.date
                    ? "bg-yellow-50"
                    : "bg-slate-100"
                }`}
              >
                <div className="text-xs text-gray-700">Day {i + 1}</div>
                <div className="text-xs text-gray-600">{d.date || "-"}</div>
                <div className="mt-1 text-sm">
                  {d.done ? "✅" : d.date ? "•" : "—"}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <aside className="p-4 bg-white rounded-2xl shadow">
        <h4 className="font-medium text-gray-900">Quick Actions</h4>
        <div className="mt-3 flex flex-col gap-2">
          <button
            onClick={() => {
              const idx = tIdx;
              if (idx === -1) return;
              const days = [...state.days];
              days[idx] = {
                ...days[idx],
                checks: Object.keys(days[idx].checks).reduce(
                  (acc, k) => ({ ...acc, [k]: true }),
                  {} as Checks
                ),
              };
              days[idx].done = true;
              setState((s) => save({ ...s, days }));
            }}
            className="px-3 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
          >
            Mark All Checked
          </button>

          <button
            onClick={() => {
              const a = JSON.stringify(state);
              const b = new Blob([a], { type: "application/json" });
              const url = URL.createObjectURL(b);
              const el = document.createElement("a");
              el.href = url;
              el.download = "75hard-progress.json";
              el.click();
            }}
            className="px-3 py-2 rounded bg-slate-100 text-gray-700 hover:bg-slate-200"
          >
            Export Progress
          </button>

          <button
            onClick={() => {
              if (confirm("Delete routine and reset to Day 1?"))
                setState(save(makeInitial()));
            }}
            className="px-3 py-2 rounded bg-red-50 text-red-700 hover:bg-red-100"
          >
            Delete Routine
          </button>
        </div>

        <div className="mt-6 text-sm text-gray-600">
          <strong>Note:</strong> This app stores everything in the {"browser's"}{" "}
          <code>localStorage</code>. Clearing browser data will remove progress.
        </div>
      </aside>
    </div>
  );
}

function labelFor(key: string) {
  switch (key) {
    case "read":
      return "Read 10+ pages";
    case "jog":
      return "Morning Jog";
    case "gym":
      return "Gym";
    case "water":
      return "1 Gallon Water";
    case "diet":
      return "Diet Followed";
    case "noAlcohol":
      return "No Alcohol / Soda";
    case "photo":
      return "Photo Taken";
    default:
      return key;
  }
}
