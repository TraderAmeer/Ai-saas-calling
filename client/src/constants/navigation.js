import {
  LayoutDashboard,
  Bot,
  PhoneCall,
  Mic,
  Users,
  Target,
  Megaphone,
  BookOpen,
  BarChart3,
  UserCheck,
  Settings,
  Cpu,
  Zap,
} from 'lucide-react';

export const NAVIGATION_ITEMS = [
  {
    category: 'Core',
    items: [
      {
        name: 'Dashboard',
        path: '/app/dashboard',
        icon: LayoutDashboard,
        badge: null,
      },
      {
        name: 'Voice Playground',
        path: '/app/voice-playground',
        icon: Mic,
        badge: 'Live Test',
      },
      {
        name: 'AI Agents',
        path: '/app/agents',
        icon: Bot,
        badge: 'Phase 3',
      },
      {
        name: 'Calls',
        path: '/app/calls',
        icon: PhoneCall,
        badge: 'Phase 3',
      },
    ],
  },
  {
    category: 'CRM & Outreach',
    items: [
      {
        name: 'Contacts',
        path: '/app/contacts',
        icon: Users,
        badge: 'Future',
      },
      {
        name: 'Speed-to-Lead Queue',
        path: '/app/leads',
        icon: Target,
        badge: 'Live',
      },
      {
        name: 'Campaigns',
        path: '/app/campaigns',
        icon: Megaphone,
        badge: 'Future',
      },
    ],
  },
  {
    category: 'Intelligence',
    items: [
      {
        name: 'Knowledge Base',
        path: '/app/knowledge',
        icon: BookOpen,
        badge: null,
      },
      {
        name: 'Models & LoRA',
        path: '/app/models',
        icon: Cpu,
        badge: 'Self-Hosted',
      },
      {
        name: 'GPU Benchmark',
        path: '/app/benchmarks',
        icon: Zap,
        badge: 'Phase 8',
      },
      {
        name: 'Analytics',
        path: '/app/analytics',
        icon: BarChart3,
        badge: 'Future',
      },
    ],
  },
  {
    category: 'Organization',
    items: [
      {
        name: 'Team Members',
        path: '/app/team',
        icon: UserCheck,
        badge: null,
      },
      {
        name: 'Settings',
        path: '/app/settings',
        icon: Settings,
        badge: null,
      },
    ],
  },
];
