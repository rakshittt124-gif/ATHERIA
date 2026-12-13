import { motion } from 'motion/react';
import { ButtonLink, CloverMark } from '../components/ui';

export default function NotFound() {
  return (
    <div className="min-h-[80vh] grid place-items-center px-5 text-center">
      <div>
        <motion.div animate={{ rotate: [0, 90, 90, 180] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} className="mx-auto w-fit text-amber">
          <CloverMark className="size-20" />
        </motion.div>
        <h1 className="mt-8 text-5xl font-medium tracking-[-0.04em]">Nothing here.</h1>
        <p className="mt-3 text-ink-soft">The page you're looking for has moved, or never existed.</p>
        <ButtonLink to="/" className="mt-8">Back home</ButtonLink>
      </div>
    </div>
  );
}
