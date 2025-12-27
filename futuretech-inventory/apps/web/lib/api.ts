"use client";

import axios from "axios";

const baseURL = process.env.NEXT_PUBLIC_API_URL;

class Api {
  client = axios.create({ baseURL, timeout: 15000 });

  setToken(token: string | null) {
    if (token) this.client.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    else delete this.client.defaults.headers.common["Authorization"];
  }
}

export const api = new Api();
