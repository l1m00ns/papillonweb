"use client";

import { useEffect } from "react";
import { useCustomizationStore } from "@/stores/use-customization-store";

/** Envoie une notification navigateur quand un rappel arrive à échéance. */
export function ReminderNotifier() {
  useEffect(() => {
    const check = () => {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      const state = useCustomizationStore.getState();
      const now = Date.now();
      for (const reminder of state.reminders) {
        if (reminder.done || reminder.notified) continue;
        if (new Date(reminder.dueAt).getTime() <= now) {
          try {
            new Notification("Rappel · PapillonWeb", { body: reminder.title, tag: reminder.id });
          } catch {
            // Certains navigateurs bloquent les notifications sans geste utilisateur.
          }
          state.markReminderNotified(reminder.id);
        }
      }
    };
    check();
    const id = setInterval(check, 20_000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", check);
    };
  }, []);
  return null;
}

/** Demande l'autorisation de notification (à appeler depuis un clic). */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (typeof Notification === "undefined") return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    const result = await Notification.requestPermission();
    return result === "granted";
  } catch {
    return false;
  }
}
