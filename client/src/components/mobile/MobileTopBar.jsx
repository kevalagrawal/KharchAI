import { Link } from 'react-router-dom';
import Avatar from '../common/Avatar';
import { SpinningLogoMark, Wordmark } from '../common/Logo';

/** App-style top bar for phones/tablets: brand on the left, avatar on the right. */
export default function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-canvas/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150 lg:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <Link to="/dashboard" aria-label="KharchAI home" className="-ml-1 flex items-center gap-1">
          <SpinningLogoMark className="h-7 w-7" />
          <Wordmark className="text-[17px]" />
        </Link>
        <Link to="/profile" aria-label="Settings">
          <Avatar size="sm" />
        </Link>
      </div>
    </header>
  );
}
