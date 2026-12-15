import type { Metadata } from 'next';
import { listWorkspaceChatAction } from '@/server/actions/chat';
import { ChatHubClient } from '@/components/chat-hub-client';

export const metadata: Metadata = {
  title: 'Unified Live Chat',
};

export default async function ChatPage() {
  const data = await listWorkspaceChatAction();
  return <ChatHubClient initialMessages={data.messages} streams={data.streams} />;
}
