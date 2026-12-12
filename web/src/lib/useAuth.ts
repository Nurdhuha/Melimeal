"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiClientError } from "./api-client";
import type { UserDTO } from "./types";

export function useGuestSession() {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const guest = await api.ensureGuest();
      setUser(guest);
      return guest;
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Tidak dapat menyiapkan sesi lokal saat ini.",
      );
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .ensureGuest()
      .then((guest) => {
        if (!active) return;
        setUser(guest);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Tidak dapat menyiapkan sesi lokal saat ini.",
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { user, setUser, loading, error, refreshSession };
}
