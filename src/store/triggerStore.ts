// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { GtmScheduleSpec, Trigger, TriggerType } from '@/types';
import { create } from 'zustand';

export interface WebSocketEvent {
  triggerId: number;
  triggerName: string;
  taskPrompt: string;
  executionId: string;
  timestamp: number;
  /** Type of trigger: webhook or scheduled */
  triggerType: TriggerType;
  /**
   * Target project ID where this task should run.
   * Future: triggers will be associated with specific projects.
   */
  projectId: string | null;
  /** Target Space ID for the project, when supplied by the backend event. */
  spaceId?: string | null;
  /** Input data from webhook request or scheduled context */
  inputData: Record<string, any>;
  /**
   * Set when this app found the execution itself (Run now, or a pending
   * execution the websocket never delivered). It has not been acknowledged
   * yet, so the server marks it missed unless the app reports it started.
   */
  needsClaim?: boolean;
}

/** A GTM schedule's firing, for GtmScheduleRunner (ADR 0011). */
export interface GtmScheduleEvent {
  executionId: string;
  triggerId: number;
  triggerName: string;
  gtm: GtmScheduleSpec;
}

/**
 * How long a GTM firing waits for `ack_confirmed`. The server marks an
 * unacknowledged firing missed after 60 seconds, so it never comes later.
 */
export const GTM_ACK_WAIT_MS = 120_000;

export type WebSocketConnectionStatus =
  'disconnected' | 'connecting' | 'connected' | 'unhealthy';

export interface RemoteControlSession {
  sessionId: string;
  url: string;
  title: string;
  expiresAt?: string;
  linkToken?: string;
}

export type RemoteControlLogStatus = 'created' | 'stopped' | 'expired';

export interface RemoteControlLogEntry {
  id: string;
  time: string;
  name: string;
  status: RemoteControlLogStatus;
}

interface TriggerStore {
  // State
  triggers: Trigger[];
  /** Executions waiting for useTriggerTaskExecutor, oldest first. */
  webSocketEvents: WebSocketEvent[];
  /**
   * GTM firings, oldest first. Each waits here until the server's
   * `ack_confirmed` for it arrives, so one the server already marked missed
   * never runs, and until GtmScheduleRunner takes it.
   */
  gtmEvents: (GtmScheduleEvent & { confirmed: boolean; receivedAt: number })[];
  /** Increments each time the execution websocket subscribes. */
  wsConnectionEpoch: number;
  /** True while this window runs useTriggerTaskExecutor. */
  executionAdmissionAvailable: boolean;
  wsConnectionStatus: WebSocketConnectionStatus;
  lastPongTimestamp: number | null;
  wsReconnectCallback: (() => void) | null;
  activeRemoteControlSessions: RemoteControlSession[];
  remoteControlLogs: RemoteControlLogEntry[];

  // Actions
  setTriggers: (triggers: Trigger[]) => void;
  setWsConnectionStatus: (status: WebSocketConnectionStatus) => void;
  markWsSubscribed: () => void;
  setExecutionAdmissionAvailable: (available: boolean) => void;
  setLastPongTimestamp: (timestamp: number | null) => void;
  setWsReconnectCallback: (callback: (() => void) | null) => void;
  triggerReconnect: () => void;
  addTrigger: (triggerData: Partial<Trigger>) => Trigger;
  updateTrigger: (triggerId: number, triggerData: Partial<Trigger>) => void;
  deleteTrigger: (triggerId: number) => void;
  getTriggerById: (triggerId: number) => Trigger | undefined;
  emitWebSocketEvent: (event: WebSocketEvent) => void;
  takeWebSocketEvents: () => WebSocketEvent[];
  emitGtmEvent: (event: GtmScheduleEvent) => void;
  confirmExecution: (executionId: string) => void;
  /** Removes and returns the GTM firings the server confirmed. */
  takeConfirmedGtmEvents: () => GtmScheduleEvent[];
  addRemoteControlSession: (session: RemoteControlSession) => void;
  removeRemoteControlSession: (sessionId: string) => void;
  addRemoteControlLog: (
    entry: Omit<RemoteControlLogEntry, 'id' | 'time'>
  ) => void;
}

export const useTriggerStore = create<TriggerStore>((set, get) => ({
  // Initialize with mock data
  triggers: [],
  webSocketEvents: [],
  gtmEvents: [],
  wsConnectionEpoch: 0,
  executionAdmissionAvailable: false,
  wsConnectionStatus: 'disconnected' as WebSocketConnectionStatus,
  lastPongTimestamp: null,
  wsReconnectCallback: null,
  activeRemoteControlSessions: [],
  remoteControlLogs: [],

  setTriggers: (triggers: Trigger[]) => {
    set({ triggers });
  },

  setWsConnectionStatus: (status: WebSocketConnectionStatus) => {
    set({ wsConnectionStatus: status });
  },

  markWsSubscribed: () => {
    set((state) => ({ wsConnectionEpoch: state.wsConnectionEpoch + 1 }));
  },

  setExecutionAdmissionAvailable: (available: boolean) => {
    set({ executionAdmissionAvailable: available });
  },

  setLastPongTimestamp: (timestamp: number | null) => {
    set({ lastPongTimestamp: timestamp });
  },

  setWsReconnectCallback: (callback: (() => void) | null) => {
    set({ wsReconnectCallback: callback });
  },

  triggerReconnect: () => {
    const callback = get().wsReconnectCallback;
    if (callback) {
      callback();
    }
  },

  addTrigger: (triggerData: Partial<Trigger>) => {
    const newTrigger: Trigger = {
      id: triggerData.id,
      ...triggerData,
    } as Trigger;

    set((state) => ({
      triggers: [...state.triggers, newTrigger],
    }));

    return newTrigger;
  },

  updateTrigger: (triggerId: number, triggerData: Partial<Trigger>) => {
    set((state) => ({
      triggers: state.triggers.map((trigger) =>
        trigger.id === triggerId
          ? { ...trigger, ...triggerData, updated_at: new Date().toISOString() }
          : trigger
      ),
    }));
  },

  deleteTrigger: (triggerId: number) => {
    set((state) => ({
      triggers: state.triggers.filter((trigger) => trigger.id !== triggerId),
    }));
  },

  getTriggerById: (triggerId: number) => {
    return get().triggers.find((t) => t.id === triggerId);
  },

  // A queue, not a slot: events that arrive in the same tick must all run.
  emitWebSocketEvent: (event: WebSocketEvent) => {
    set((state) => ({ webSocketEvents: [...state.webSocketEvents, event] }));
  },

  takeWebSocketEvents: () => {
    const events = get().webSocketEvents;
    if (events.length) set({ webSocketEvents: [] });
    return events;
  },

  emitGtmEvent: (event: GtmScheduleEvent) => {
    const now = Date.now();
    set((state) => ({
      gtmEvents: [
        // Firings never confirmed by now never will be.
        ...state.gtmEvents.filter(
          (waiting) =>
            waiting.confirmed || now - waiting.receivedAt < GTM_ACK_WAIT_MS
        ),
        { ...event, confirmed: false, receivedAt: now },
      ],
    }));
  },

  confirmExecution: (executionId: string) => {
    set((state) => ({
      gtmEvents: state.gtmEvents.map((event) =>
        event.executionId === executionId
          ? { ...event, confirmed: true }
          : event
      ),
    }));
  },

  takeConfirmedGtmEvents: () => {
    const { gtmEvents } = get();
    const taken = gtmEvents.filter((event) => event.confirmed);
    if (!taken.length) return [];
    set({ gtmEvents: gtmEvents.filter((event) => !event.confirmed) });
    return taken.map(
      ({ confirmed: _confirmed, receivedAt: _receivedAt, ...event }) => event
    );
  },

  addRemoteControlSession: (session: RemoteControlSession) => {
    set((state) => ({
      activeRemoteControlSessions: [
        ...state.activeRemoteControlSessions,
        session,
      ],
    }));
  },

  removeRemoteControlSession: (sessionId: string) => {
    set((state) => ({
      activeRemoteControlSessions: state.activeRemoteControlSessions.filter(
        (s) => s.sessionId !== sessionId
      ),
    }));
  },

  addRemoteControlLog: (entry) => {
    const newEntry: RemoteControlLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      time: new Date().toISOString(),
      ...entry,
    };
    set((state) => ({
      remoteControlLogs: [...state.remoteControlLogs, newEntry],
    }));
  },
}));
