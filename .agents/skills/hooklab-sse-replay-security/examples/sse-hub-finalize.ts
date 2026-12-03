import { Observable, Subject, finalize, interval, map, merge } from 'rxjs';

export interface SseMessageEvent {
  id?: string;
  type: 'request.captured' | 'heartbeat';
  data: unknown;
}

export class SseHubExample {
  private readonly channels = new Map<
    string,
    { subject: Subject<SseMessageEvent>; refCount: number }
  >();

  subscribe(endpointId: string): Observable<SseMessageEvent> {
    let channel = this.channels.get(endpointId);
    if (!channel) {
      channel = { subject: new Subject<SseMessageEvent>(), refCount: 0 };
      this.channels.set(endpointId, channel);
    }
    channel.refCount += 1;

    const heartbeat$ = interval(15_000).pipe(
      map(
        (): SseMessageEvent => ({
          type: 'heartbeat',
          data: { ts: new Date().toISOString() },
        }),
      ),
    );

    return merge(channel.subject.asObservable(), heartbeat$).pipe(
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
}
