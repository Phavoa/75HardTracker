"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bell, Camera, Trash2, CheckCircle, Circle } from "lucide-react";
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
  const [videoReady, setVideoReady] = useState(false);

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
    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      // 10MB limit
      alert("File size too large. Please select an image under 10MB.");
      return;
    }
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
    reader.onerror = () => {
      alert("Error reading file. Please try again.");
    };
    reader.readAsDataURL(file);
  }

  async function startCamera() {
    if (location.protocol !== "https:" && location.hostname !== "localhost") {
      alert("Camera access requires HTTPS. Please use a secure connection.");
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      };

      console.log("Requesting camera with constraints:", constraints);
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log("Got stream:", stream);

      if (!videoRef.current) throw new Error("Video ref missing");
      // Make sure video element is muted so autoplay is allowed
      videoRef.current.muted = true;
      // attach stream
      videoRef.current.srcObject = stream;

      // set playsInline (important on iOS/Safari)
      videoRef.current.playsInline = true; // TS may need cast

      // Wait for metadata then attempt play, with error handling
      videoRef.current.onloadedmetadata = async () => {
        try {
          await videoRef.current!.play();
          console.log(
            "Video playing, videoWidth:",
            videoRef.current!.videoWidth,
            "videoHeight:",
            videoRef.current!.videoHeight
          );
          setVideoReady(true);
        } catch (playErr) {
          console.error("video.play() failed:", playErr);
          alert(
            "Failed to start video playback. Check permissions and autoplay settings."
          );
        }
      };

      setCameraOn(true);
    } catch (e: unknown) {
      console.error("startCamera error:", e);
      let message = "Camera not available.";
      if (e instanceof Error) {
        if ((e as any).name === "NotAllowedError") {
          message =
            "Camera permission denied. Please allow camera access in browser settings.";
        } else if ((e as any).name === "NotFoundError") {
          message = "No camera found on this device.";
        } else if ((e as any).name === "NotReadableError") {
          message = "Camera is already in use by another application.";
        } else if ((e as any).name === "OverconstrainedError") {
          message =
            "Requested camera constraints cannot be satisfied by any device.";
        } else {
          message = e.message || String(e);
        }
      }
      alert(message);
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
    setVideoReady(false);
  }

  function capture(index: number) {
    const v = videoRef.current;
    if (!v) {
      alert("Camera not initialized.");
      return;
    }
    // If no dimensions yet, warn user
    if (!v.videoWidth || !v.videoHeight) {
      alert(
        "Camera not ready — video dimensions not available yet. Please wait a moment."
      );
      return;
    }
    try {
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
    } catch (e) {
      console.error("Failed to capture photo:", e);
      alert("Failed to capture photo. Please try again.");
    }
  }

  function resetAll() {
    if (
      !confirm(
        "Reset progress and start from Day 1? This will delete all your progress."
      )
    )
      return;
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
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
      <div className="lg:col-span-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
          <div>
            <h2 className="text-lg font-medium text-gray-900">
              {"Today's"} Checklist
            </h2>
            <p className="text-sm text-gray-600">
              Complete all checks to mark the day as done.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <motion.button
              onClick={() => {
                Notification.requestPermission();
                alert("Notification permission requested.");
              }}
              className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-gray-700 transition-colors"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              title="Enable Notifications"
            >
              <Bell size={16} />
            </motion.button>
            <motion.button
              onClick={() => resetAll()}
              className="p-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              title="Reset Progress"
            >
              <Trash2 size={14} />
            </motion.button>
          </div>
        </div>

        <motion.div
          className="bg-neutral-50 rounded-2xl p-4 shadow-lg"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {tIdx === -1 ? (
            <div className="p-6 text-sm text-gray-600">
              {" Today's"} slot not initialized — reload to create it.
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.2 }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <h3 className="font-medium text-gray-900 mb-2">
                    Daily Tasks
                  </h3>
                </div>
                {Object.entries(state.days[tIdx].checks).map(([k, v]) => (
                  <motion.label
                    key={k}
                    className="flex items-center gap-3 p-3 bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="relative">
                      <input
                        type="checkbox"
                        checked={v as boolean}
                        onChange={() => toggle(tIdx, k as keyof Checks)}
                        className="sr-only"
                      />
                      {v ? (
                        <CheckCircle className="w-5 h-5 text-green-600" />
                      ) : (
                        <Circle className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                    <span
                      className={`text-sm ${
                        v ? "text-gray-900 font-medium" : "text-gray-700"
                      }`}
                    >
                      {labelFor(k)}
                    </span>
                  </motion.label>
                ))}
              </div>

              <div className="mt-4">
                <h3 className="font-medium text-gray-900">Photo</h3>
                <div className="mt-2 flex flex-col sm:flex-row gap-3 items-start">
                  <div>
                    {state.days[tIdx].photo ? (
                      <img
                        src={state.days[tIdx].photo as string}
                        className="w-32 h-32 sm:w-40 sm:h-40 object-cover rounded-lg shadow"
                      />
                    ) : (
                      <div className="w-32 h-32 sm:w-40 sm:h-40 bg-white rounded-lg flex items-center justify-center text-sm text-gray-500">
                        No Photo
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 w-full sm:w-auto">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFile(tIdx, e.target.files?.[0])}
                    />
                    <video
                      ref={videoRef}
                      className={`w-full h-full rounded bg-black/50 ${
                        cameraOn ? "" : "hidden"
                      }`}
                      autoPlay
                      muted
                      playsInline
                    />
                    {cameraOn ? (
                      <div className="mt-2 flex gap-2">
                        <motion.button
                          onClick={() => capture(tIdx)}
                          className="px-3 py-2 rounded-lg bg-green-600 text-white font-medium"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          Capture
                        </motion.button>
                        <motion.button
                          onClick={() => stopCamera()}
                          className="px-3 py-2 rounded-lg bg-slate-200 text-gray-700 font-medium"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          Stop
                        </motion.button>
                      </div>
                    ) : (
                      <motion.button
                        onClick={() => startCamera()}
                        className="px-3 py-2 rounded-lg bg-blue-600 text-white flex items-center gap-2 font-medium"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Camera size={14} /> Use Camera
                      </motion.button>
                    )}
                  </div>
                </div>

                <motion.div
                  className={`mt-4 p-3 rounded-lg text-sm font-medium ${
                    state.days[tIdx].done
                      ? "bg-green-50 text-green-800 border border-green-200"
                      : "bg-yellow-50 text-yellow-800 border border-yellow-200"
                  }`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  Status:{" "}
                  <strong>
                    {state.days[tIdx].done ? "Complete" : "Incomplete"}
                  </strong>
                </motion.div>
              </div>
            </motion.div>
          )}
        </motion.div>

        <div className="mt-6">
          <h3 className="text-lg font-medium text-gray-900">
            Progress Overview
          </h3>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 mt-3">
            {state.days.map((d, i) => (
              <motion.div
                key={i}
                className={`p-2 rounded-lg border transition-all duration-200 ${
                  d.done && d.date
                    ? "bg-emerald-100 border-emerald-200 shadow-sm"
                    : d.date
                    ? "bg-yellow-50 border-yellow-200"
                    : "bg-slate-100 border-slate-200"
                }`}
                whileHover={{ scale: 1.05 }}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2, delay: i * 0.01 }}
              >
                <div className="text-xs font-medium text-gray-700">
                  Day {i + 1}
                </div>
                <div className="text-xs text-gray-600">{d.date || "-"}</div>
                <div className="mt-1 flex justify-center">
                  {d.done ? (
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                  ) : d.date ? (
                    <Circle className="w-4 h-4 text-yellow-500" />
                  ) : (
                    <div className="w-4 h-4 rounded-full bg-slate-300"></div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <aside className="p-4 bg-white rounded-2xl shadow mt-6 lg:mt-0">
        <h4 className="font-medium text-gray-900">Quick Actions</h4>
        <div className="mt-3 flex flex-col gap-2">
          <motion.button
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
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors font-medium"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            Mark All Checked
          </motion.button>

          <motion.button
            onClick={() => {
              const a = JSON.stringify(state);
              const b = new Blob([a], { type: "application/json" });
              const url = URL.createObjectURL(b);
              const el = document.createElement("a");
              el.href = url;
              el.download = "75hard-progress.json";
              el.click();
            }}
            className="px-4 py-2 rounded-lg bg-slate-100 text-gray-700 hover:bg-slate-200 transition-colors font-medium"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            Export Progress
          </motion.button>

          <motion.button
            onClick={() => {
              if (
                confirm(
                  "Delete routine and reset to Day 1? This will permanently delete all your progress."
                )
              )
                setState(save(makeInitial()));
            }}
            className="px-4 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 transition-colors font-medium"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            Delete Routine
          </motion.button>
        </div>

        <div className="mt-6 text-sm text-gray-600">
          <strong>Note:</strong> This app stores everything in the {"browser's"}{" "}
          <code>localStorage</code>. Clearing browser data will remove progress.
        </div>

        <div className="mt-6">
          <h4 className="font-medium text-gray-900 mb-3">What is 75 Hard?</h4>
          <div className="text-sm text-gray-600 space-y-2">
            <p>
              <strong>75 Hard</strong> is a 75-day mental toughness program
              created by Andy Frisella. The challenge requires strict adherence
              to these rules:
            </p>
            <ul className="list-disc list-inside space-y-1">
              <li>Follow a diet with no cheat meals or alcohol</li>
              <li>Complete two 45-minute workouts daily (one outdoors)</li>
              <li>Drink a gallon of water each day</li>
              <li>Read 10 pages of a non-fiction book daily</li>
              <li>Take progress pictures daily</li>
            </ul>
            <p className="mt-2">
              <strong>
                If you miss a single day, you start over from Day 1.
              </strong>{" "}
              No exceptions, no excuses.
            </p>
          </div>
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
