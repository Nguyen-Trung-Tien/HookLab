import { Injectable, MessageEvent } from '@nestjs/common';
import { Observable, Subject, finalize, from, interval, map, merge, concat } from 'rxjs';
import type { CapturedRequestSummaryDto } from '@hooklab/shared';

interface EndpointSseChannel {
  subject: Subject<MessageEvent>;
  refCount: number;
  ringBuffer: Array<{ id: string; event: MessageEvent }>;
}

const MAX_RING_BUFFER = 50;
const HEARTBEAT_INTERVAL_MS = 15_000;

@Injectable()
export class SseHubService {
  private readonly channels = new Map<string, EndpointSseChannel>();

  publishRequestCaptured(endpointId: string, payload: CapturedRequestSummaryDto): void {
    const channel = this.channels.get(endpointId);
    const event: MessageEvent = {
      id: payload.id,
      type: 'request.captured',
      data: payload,
    };

    if (!channel) {
      return;
    }

    channel.ringBuffer.push({ id: payload.id, event });
    if (channel.ringBuffer.length > MAX_RING_BUFFER) {
      channel.ringBuffer.shift();
    }

    channel.subject.next(event);
  }

  subscribe(endpointId: string, lastEventId?: string): Observable<MessageEvent> {
    let channel = this.channels.get(endpointId);
    if (!channel) {
      channel = {
        subject: new Subject<MessageEvent>(),
        refCount: 0,
        ringBuffer: [],
      };
      this.channels.set(endpointId, channel);
    }
    channel.refCount += 1;

    const missedEvents = this.getMissedEvents(channel, lastEventId);

    const heartbeat$ = interval(HEARTBEAT_INTERVAL_MS).pipe(
      map(
        (): MessageEvent => ({
          type: 'heartbeat',
          data: { ts: new Date().toISOString() },
        }),
      ),
    );

    const live$ = merge(channel.subject.asObservable(), heartbeat$);
    const stream$ = missedEvents.length > 0 ? concat(from(missedEvents), live$) : live$;

    return stream$.pipe(
      finalize(() => {
        const current = this.channels.get(endpointId);
        if (!current) return;
        current.refCount -= 1;
        if (current.refCount <= 0) {
          current.subject.complete();
          this.channels.delete(endpointId);
        }
      }),
    );
  }

  private getMissedEvents(channel: EndpointSseChannel, lastEventId?: string): MessageEvent[] {
    if (!lastEventId) {
      return [];
    }
    const idx = channel.ringBuffer.findIndex((item) => item.id === lastEventId);
    if (idx === -1) {
      return [];
    }
    return channel.ringBuffer.slice(idx + 1).map((item) => item.event);
  }
}
