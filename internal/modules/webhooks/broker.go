package webhooks

import (
	"sync"

	"github.com/google/uuid"
)

// eventBroker fans out newly captured Events to any number of live
// subscribers per endpoint — the backing mechanism for the endpoint detail
// page's "listen for events" SSE stream. Purely in-memory: a subscriber
// only sees events captured while its connection is open, and nothing
// survives a process restart. That's fine here — the REST list endpoint is
// still the source of truth for history; this is additive, live-only.
type eventBroker struct {
	mu   sync.Mutex
	subs map[uuid.UUID]map[chan Event]struct{}
}

func newEventBroker() *eventBroker {
	return &eventBroker{subs: make(map[uuid.UUID]map[chan Event]struct{})}
}

// subscribe registers a new listener for endpointID. The returned channel
// is buffered so one slow consumer can't block Capture/ReplayEvent; if the
// buffer fills, publish drops the event for that subscriber rather than
// blocking. unsubscribe must be called exactly once (callers defer it).
func (b *eventBroker) subscribe(endpointID uuid.UUID) (ch chan Event, unsubscribe func()) {
	ch = make(chan Event, 8)
	b.mu.Lock()
	if b.subs[endpointID] == nil {
		b.subs[endpointID] = make(map[chan Event]struct{})
	}
	b.subs[endpointID][ch] = struct{}{}
	b.mu.Unlock()

	return ch, func() {
		b.mu.Lock()
		delete(b.subs[endpointID], ch)
		if len(b.subs[endpointID]) == 0 {
			delete(b.subs, endpointID)
		}
		b.mu.Unlock()
		close(ch)
	}
}

func (b *eventBroker) publish(endpointID uuid.UUID, e Event) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for ch := range b.subs[endpointID] {
		select {
		case ch <- e:
		default: // slow/stuck subscriber — drop rather than block the capture path
		}
	}
}
