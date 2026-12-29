import { useEffect } from 'react';

// Phones only: tell the host page how tall the current step really is, so the
// iframe can match it and nothing ever scrolls inside the frame.
//
// The height is measured from the step's own content ([data-slide] is
// height:auto below 768px), never from the viewport, so it cannot echo the
// iframe's height back and grow the frame in a loop. At 768px and up the app
// asks the host to drop any inline height and keep its own desktop sizing.
const MOBILE_MAX = 767;

export default function useReportHeight(step) {
    useEffect(() => {
        if (window.parent === window) return undefined;

        let last = 0;
        let frame = 0;

        const send = (force) => {
            frame = 0;
            if (window.innerWidth > MOBILE_MAX) {
                if (last !== -1) {
                    last = -1;
                    window.parent.postMessage({ type: 'resize', reset: true, source: 'obg-quote' }, '*');
                }
                return;
            }
            const slides = document.querySelectorAll('[data-slide]');
            let h = 0;
            slides.forEach((el) => { h = Math.max(h, Math.ceil(el.getBoundingClientRect().height)); });
            if (!h || (h === last && force !== true)) return;
            last = h;
            window.parent.postMessage({ type: 'resize', height: h, step, source: 'obg-quote' }, '*');
        };
        const schedule = () => { if (!frame) frame = requestAnimationFrame(send); };

        const ro = 'ResizeObserver' in window ? new ResizeObserver(schedule) : null;
        const observe = () => {
            if (!ro) return;
            ro.disconnect();
            document.querySelectorAll('[data-slide]').forEach((el) => ro.observe(el));
            schedule();
        };
        const mo = new MutationObserver(observe);
        mo.observe(document.getElementById('root'), { childList: true, subtree: true });
        window.addEventListener('resize', schedule);
        observe();
        // The host's listener can attach after our first message; say it again.
        const t1 = setTimeout(() => send(true), 700);
        const t2 = setTimeout(() => send(true), 2000);
        window.addEventListener('load', schedule);
        // Web fonts can change line breaks after first paint.
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);

        return () => {
            mo.disconnect();
            if (ro) ro.disconnect();
            window.removeEventListener('resize', schedule);
            window.removeEventListener('load', schedule);
            clearTimeout(t1);
            clearTimeout(t2);
            if (frame) cancelAnimationFrame(frame);
        };
    }, [step]);
}
