import type { Project } from "./types";

/**
 * Every project, in the order the "View all" list shows them. Only `featured` ones are listed by default (the
 * owner's three picks, 2026-12-25: the projects with real screenshots); the rest sit behind "View all" and stay
 * reachable at `#/project/:id`.
 *
 * Icons, screenshots and clips live in `public/projects/<id>/`. content.test.ts checks that every path named here
 * exists there.
 */
export const projects: Project[] = [
  {
    id: "eiyu-system",
    title: "Eiyu-System",
    subtitle: "Habit tracker as RPG progression",
    summary:
      "Habit apps guilt you into streaks — this one turns daily habits into RPG character progression instead, grounded in Atomic Habits mechanics.",
    description: [
      "Habit apps guilt you into streaks. Eiyu-System turns daily habits into RPG character progression (Solo Leveling aesthetic) instead, grounded in Atomic Habits mechanics.",
      "Built with React Native, Expo, and Supabase. In active development, with a live demo already deployed.",
    ],
    highlights: [
      "Every habit trains a stat: finishing a quest earns STR, INT, DEX, WIS or CHA experience, and your stats level up.",
      "Daily quests, one-time quests, a backlog, and multi-stage long quests that track progress over weeks.",
      "A missed day freezes your streak instead of resetting it, and a 24-hour Recovery Quest saves it. On Android, quests keep working offline and sync later.",
    ],
    role: "Solo developer",
    status: "in-progress",
    category: "mobile",
    year: "2026",
    stack: ["React Native", "Expo", "Supabase", "TypeScript"],
    thumbnail: {
      src: "/projects/eiyu-system/icon.svg",
      alt: "Eiyu-System app icon",
      placeholder: { kind: "gradient", seed: "eiyu-system", from: "#12273f", to: "#06101c" },
    },
    media: [
      {
        src: "/projects/eiyu-system/board.webp",
        alt: "The Eiyu-System web board: attribute levels on the left, daily, one-time and backlog quest lanes on the right.",
        caption: "The quest board. Completing a quest awards stat XP.",
        frame: "browser",
      },
      {
        src: "/projects/eiyu-system/long-quests.webp",
        alt: "A long quest called Run a 10K with four stages and a progress bar at 25 percent.",
        caption: "Long quests: a chain of stages with its own progress bar.",
        frame: "browser",
      },
      {
        src: "/projects/eiyu-system/recovery.webp",
        alt: "A Recovery Required dialog showing a frozen streak and its penalty quest.",
        caption: "A missed day freezes the streak until its Recovery Quest is done.",
        frame: "browser",
      },
      {
        src: "/projects/eiyu-system/phone-board.webp",
        alt: "The Eiyu-System board on Android, with a notice that one change is waiting to sync.",
        caption: "The same board on Android, with an offline change waiting to sync.",
        frame: "phone",
      },
      {
        src: "/projects/eiyu-system/phone-long-quest.webp",
        alt: "The New Long Quest form on Android with two stages filled in.",
        caption: "Creating a long quest on Android.",
        frame: "phone",
      },
      {
        src: "/projects/eiyu-system/clip-poster.webp",
        video: "/projects/eiyu-system/clip.mp4",
        captions: "/projects/eiyu-system/clip.vtt",
        alt: "Demo clip: checking off a quest on the board and opening the Status screen.",
        caption: "Short clip: completing a quest and watching the stats level up.",
        frame: "browser",
      },
    ],
    links: [
      { label: "Live demo", href: "https://eiyu-system.vercel.app", kind: "live" },
      { label: "Repository", href: "https://github.com/McLector/Eiyu-System", kind: "repo" },
    ],
    featured: true,
  },
  {
    id: "taskbuddy",
    title: "TaskBuddy",
    subtitle: "PH home-services marketplace",
    summary:
      "Group thesis project: clients post jobs, providers apply, and a Random Forest model invites the best-matched providers once a job passes its urgency deadline.",
    description: [
      "A Philippine home-services marketplace. Clients post jobs, providers apply, and a Random Forest model invites the best-matched providers once a job passes its urgency deadline.",
      "A client pays at hire, the payment is held in escrow, and it is released to the provider's GCash, Maya or bank account once the job is confirmed done (Xendit test mode).",
      "My role: mobile developer, scrum master for our agile sprints, and a significant contribution to the planning document and paper.",
    ],
    highlights: [
      "Clients post a job (category, Taglish description, location and urgency) or book a service such as plumbing, cleaning or handyman work.",
      "Providers need an approved identity check and a TESDA, PRC or trade certificate before they can apply or be hired.",
      "The client pays at hire; the payment is held in escrow and released to the provider when the job is confirmed done. I was mobile developer and scrum master.",
    ],
    role: "Mobile developer · Scrum master",
    status: "in-progress",
    category: "mobile",
    year: "2026",
    stack: ["React Native", "Random Forest", "Xendit"],
    thumbnail: {
      src: "/projects/taskbuddy/icon.webp",
      alt: "TaskBuddy app icon",
      placeholder: { kind: "gradient", seed: "taskbuddy", from: "#f3f9ff", to: "#cfe4ff" },
    },
    media: [
      {
        src: "/projects/taskbuddy/apps.webp",
        alt: "The TaskBuddy client app and provider app side by side, under the words Verified providers.",
        caption: "The client and provider apps side by side.",
        frame: "none",
      },
      {
        src: "/projects/taskbuddy/client-home.webp",
        alt: "The client home screen with a Post a job card and service shortcuts for plumbing, cleaning and handyman work.",
        caption: "Client home: post a job or book a service.",
        frame: "none",
        portrait: true,
      },
      {
        src: "/projects/taskbuddy/provider-home.webp",
        alt: "The provider home screen with an availability switch and open jobs nearby, with distances and prices.",
        caption: "Provider home: open jobs near you, with distance and pay.",
        frame: "none",
        portrait: true,
      },
      {
        src: "/projects/taskbuddy/verify.webp",
        alt: "Step 4 of 5 of provider verification: choosing a certificate type and uploading a specimen certificate.",
        caption: "Getting verified: a provider uploads their trade certificate.",
        frame: "none",
      },
      {
        src: "/projects/taskbuddy/clip-poster.webp",
        video: "/projects/taskbuddy/clip.mp4",
        alt: "Demo clip of the client and provider apps.",
        caption: "Short clip: the client and provider flows.",
        frame: "none",
      },
    ],
    links: [
      { label: "Repository", href: "https://github.com/erianthe17/taskbuddy", kind: "repo" },
    ],
    featured: true,
  },
  {
    id: "stark-rent",
    title: "StarkRent",
    subtitle: "Construction equipment rental",
    summary:
      "A construction equipment rental app built with React Native, Expo SDK 57, and Supabase — with RLS and a migration-managed schema.",
    description: [
      "A construction equipment rental app. React Native + Expo SDK 57 + Supabase, with row-level security and a migration-managed schema.",
    ],
    role: "Solo developer",
    status: "in-progress",
    category: "mobile",
    year: "2026",
    stack: ["React Native", "Expo SDK 57", "Supabase", "RLS"],
    thumbnail: {
      src: "/projects/stark-rent/icon.webp",
      alt: "StarkRent app icon",
      placeholder: { kind: "gradient", seed: "stark-rent", from: "#1e293b", to: "#0b1120" },
    },
    links: [
      { label: "Repository", href: "https://github.com/McLector/Stark-Rent", kind: "repo" },
    ],
    featured: false,
  },
  {
    id: "esp32-study-monitor",
    title: "DeskPulse",
    subtitle: "ESP32 study & ergonomics monitor",
    summary:
      "A desk-mounted IoT ergonomics monitor: ESP32 + IR/PIR/sound/temperature sensors track study time and distractions, alert you to take a break, and report live to a Blynk dashboard.",
    description: [
      "A desk-mounted IoT ergonomics monitor. ESP32 with IR, PIR, sound, and temperature sensors tracks study time and distractions, alerts you to take a break, and reports live to a Blynk dashboard.",
      "Hardware and firmware. DeskPulse 2.0 is a ground-up rebuild of the 1.0 firmware, with a full debugging write-up for the trickiest sensor.",
    ],
    role: "Solo developer",
    status: "complete",
    category: "iot",
    year: "2026",
    stack: ["ESP32", "C++", "Blynk", "IoT sensors"],
    thumbnail: {
      src: "/projects/esp32-study-monitor/icon.svg",
      alt: "DeskPulse icon",
      placeholder: { kind: "gradient", seed: "esp32-study-monitor", from: "#3ddc97", to: "#2f6bff" },
    },
    links: [
      {
        label: "Repository",
        href: "https://github.com/McLector/DeskPulse_esp32-study-monitor",
        kind: "repo",
      },
    ],
    featured: false,
  },
  {
    id: "cleanops",
    title: "CleanOps",
    subtitle: "Cleaning-jobs service marketplace",
    summary:
      "A Next.js service marketplace for cleaning jobs with real-time geolocation, a mock escrow system, and job dispatching.",
    description: [
      "A Next.js service marketplace for cleaning jobs, with real-time geolocation, a mock escrow system, and job dispatching.",
      "My role: QA and primary tester, running feedback cycles with the developer; I also contributed to the planning document rather than the implementation.",
    ],
    role: "QA · Primary tester",
    status: "in-progress",
    category: "web",
    year: "2026",
    stack: ["Next.js", "Supabase", "PostGIS"],
    thumbnail: {
      src: "/projects/cleanops/icon.svg",
      alt: "CleanOps icon",
      placeholder: { kind: "gradient", seed: "cleanops", from: "#5cc8ff", to: "#1f4fb8" },
    },
    media: [
      {
        src: "/projects/cleanops/landing.webp",
        alt: "The CleanOps landing page: Transform Your Cleaning Business with Smart Job Management.",
        caption: "The public landing page.",
        frame: "browser",
      },
      {
        src: "/projects/cleanops/signup.webp",
        alt: "The CleanOps sign-up form with a choice between a customer and an employee account.",
        caption: "Sign-up: choose a customer or employee account.",
        frame: "browser",
      },
    ],
    links: [
      { label: "Live demo", href: "https://clean-ops-alpha.vercel.app/", kind: "live" },
      { label: "Repository", href: "https://github.com/McLector/cleanOps", kind: "repo" },
    ],
    featured: false,
  },
  {
    id: "welcome-to-lipa-city",
    title: "Welcome to Lipa City",
    subtitle: "Roblox tour of Lipa City landmarks",
    summary:
      "An art-appreciation project: a Roblox tour that introduces Lipa City's cultural identity through its landmarks.",
    description: [
      "A Roblox tour of Lipa City's landmarks that introduces the city's cultural identity through tourist destinations. Each site is generated by code, with NPC guides and a passport-stamp system to track the places you have visited.",
      "My role: lead developer, building most of the game and integrating teammates' pull requests. Verified with Luau unit tests and automated build checks.",
    ],
    highlights: [
      "Ten real Lipa destinations, each built by Luau scripts, with a local guide who shares stories and facts.",
      "Stamp all ten sites in the Lipa Passport to earn a certificate.",
      "I led development, built most of the game and merged teammates' pull requests, checked by Luau unit tests.",
    ],
    role: "Lead developer",
    status: "complete",
    category: "game",
    year: "2026",
    stack: ["Luau", "Roblox Studio"],
    thumbnail: {
      src: "/projects/welcome-to-lipa-city/icon.svg",
      alt: "Welcome to Lipa City icon",
      placeholder: { kind: "gradient", seed: "welcome-to-lipa-city", from: "#ffb347", to: "#ff5f7e" },
    },
    media: [
      {
        src: "/projects/welcome-to-lipa-city/carmel-church.webp",
        alt: "The Carmel Church facade in the game at sunset, with a jeepney stop and an NPC guide in the plaza.",
        caption: "Carmel Church, with a jeepney stop and an NPC guide.",
        frame: "none",
      },
      {
        src: "/projects/welcome-to-lipa-city/resort.webp",
        alt: "An aerial view of a resort site in the game, with palm trees and pools.",
        caption: "A resort site seen from above.",
        frame: "none",
      },
      {
        src: "/projects/welcome-to-lipa-city/market.webp",
        alt: "The public market street in the game, with jeepneys parked out front.",
        caption: "The public market street, with jeepneys.",
        frame: "none",
      },
    ],
    links: [
      { label: "Repository", href: "https://github.com/McLector/Lipa-Highlights-Rblx", kind: "repo" },
    ],
    featured: true,
  },
  {
    id: "mal-voice-assistant",
    title: "Mal Voice Assistant",
    subtitle: "Local-first AI voice assistant",
    summary:
      "A local-first voice assistant: Groq Whisper STT + LLM + Windows SAPI TTS. A quick, finished side project.",
    description: [
      "A local-first voice assistant combining Groq's Whisper speech-to-text, an LLM for responses, and Windows SAPI for text-to-speech.",
      "A quick, finished side project.",
    ],
    role: "Solo developer",
    status: "complete",
    category: "desktop",
    year: "2025",
    stack: ["Python", "Groq", "Whisper", "Windows SAPI"],
    thumbnail: {
      src: "/projects/mal-voice-assistant/icon.svg",
      alt: "Mal Voice Assistant icon",
      placeholder: { kind: "gradient", seed: "mal-voice-assistant", from: "#b34fff", to: "#4f7cff" },
    },
    links: [
      { label: "Repository", href: "https://github.com/McLector/mal-voice-assistant", kind: "repo" },
    ],
    featured: false,
  },
  {
    id: "vahlorun",
    title: "Vahlorun",
    subtitle: "Browser-based pixel-art RPG",
    summary: "A browser-based pixel-art RPG — still in planning.",
    description: ["A browser-based pixel-art RPG. Currently in the planning stage — more to come."],
    role: "Solo developer",
    status: "planning",
    category: "game",
    year: "2026",
    stack: ["TypeScript", "Canvas API"],
    thumbnail: {
      src: "/projects/vahlorun/icon.svg",
      alt: "Vahlorun icon",
      placeholder: { kind: "gradient", seed: "vahlorun", from: "#1c1c2e", to: "#3b5bdb" },
    },
    links: [
      { label: "GitHub profile", href: "https://github.com/McLector", kind: "repo" },
    ],
    featured: false,
  },
];
