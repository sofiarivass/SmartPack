import React from 'react';

interface Props {
  collapsed: boolean;
  onOpenSearch?: () => void;
  onOpenNotifications?: () => void;
  unreadCount?: number;
}

export const Header: React.FC<Props> = ({ collapsed }) => {
  const avatarUrl =
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDwFpVyvEc77JmIoCmGQIjea7gJlJluCpwAFo0N-Og8p7Xkcx5YPftIKDm7_tItMGQLbjEtaPlufiWC8q69HQX8u2jWgXd2pC4_wiJ0dtlR8ngQnpE4gyxKbDkrKErbIqDUODieN1WvBPI-MJMzUfBIMgzaI69ZcY7qA2dr-gx4xQNvQccjXSYvm4i9qFi4_OZv_c2QvVNglt5KFx-QWie9SnYlmVk2hsEJqD0qFg';

  return (
    <header
      className={`fixed top-0 ${
        collapsed ? 'left-20' : 'left-72'
      } right-0 h-16 bg-surface-container-lowest/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 flex items-center justify-end px-space-xl transition-all duration-300 border-b border-surface-container/40`}
    >
      {/* Right side: Operator Profile */}
      <div className="flex items-center gap-space-md">
        <div className="flex flex-col text-right hidden sm:flex">
          <span className="font-label-md text-label-md text-on-surface font-semibold leading-tight">
            Elena Morales
          </span>
          <span className="font-label-sm text-label-sm text-on-surface-variant leading-tight">
            Operador Principal
          </span>
        </div>
        <img
          alt="Elena Morales"
          className="w-8 h-8 rounded-full object-cover shadow-sm ring-1 ring-surface-container"
          src={avatarUrl}
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
      </div>
    </header>
  );
};
