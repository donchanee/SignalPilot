"use client";

import { inferService } from "@signalpilot/schema";
import type { InvestigationResult } from "@signalpilot/schema";

const API_URL = process.env.NEXT_PUBLIC_SIGNALPILOT_API_URL ?? "http://localhost:4000";

export type ApiResponse<T> = {
  data: T;
};

export type InvestigationSnapshot = InvestigationResult;

export async function fetchInvestigationSnapshot(question: string): Promise<InvestigationSnapshot> {
  const response = await post<ApiResponse<InvestigationResult>>("/investigations", {
    question,
    minutes: 60,
    limit: 20,
    service: inferService(question)
  });

  return response.data;
}

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

