import React from 'react'
import FloatingChatWidget from '@/widgets/floating-chat';

const Home = () => {
  return (
    <div>
            <FloatingChatWidget api="/api/chat" modelId="gemini-1.5-flash" title="Ask AI" />
    </div>
  )
}

export default Home