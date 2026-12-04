import { motion } from 'framer-motion';

const NODES = [
  { id: 1, top: '12%', left: '18%', size: 3, color: 'bg-cyan-400', dur: 6 },
  { id: 2, top: '28%', left: '82%', size: 4, color: 'bg-fuchsia-400', dur: 8 },
  { id: 3, top: '64%', left: '14%', size: 3, color: 'bg-blue-400', dur: 7 },
  { id: 4, top: '78%', left: '76%', size: 4, color: 'bg-cyan-300', dur: 9 },
  { id: 5, top: '42%', left: '52%', size: 2, color: 'bg-purple-400', dur: 6.5 },
  { id: 6, top: '86%', left: '36%', size: 3, color: 'bg-cyan-400', dur: 7.5 },
];

export function AmbientParticles() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      {NODES.map((n) => (
        <motion.span
          key={n.id}
          style={{ top: n.top, left: n.left, width: n.size, height: n.size }}
          animate={{ y: [-12, 12, -12], opacity: [0.25, 0.75, 0.25] }}
          transition={{ duration: n.dur, repeat: Infinity, ease: 'easeInOut' }}
          className={`absolute rounded-full ${n.color} blur-[0.5px]`}
        />
      ))}
    </div>
  );
}