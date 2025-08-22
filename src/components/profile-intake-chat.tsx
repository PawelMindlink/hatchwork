'use client';

import { useState, useRef, useEffect, type FormEvent } from 'react';
import { runProfileIntake, logEvent } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Bot, User, Loader2, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import { type UserProfile, type ChatMessage } from '@/lib/types';


type ProfileIntakeChatProps = {
  onComplete: (profile: UserProfile) => void;
};

export function ProfileIntakeChat({ onComplete }: ProfileIntakeChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: "Hello! I'm here to help you find your next job. To start, could you tell me what kind of role you're looking for?",
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  useEffect(() => {
    // Log chat_start event when component mounts
    logEvent({ type: 'chat_start', payload: {} });
  }, []);

  useEffect(scrollToBottom, [messages, isLoading]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = { role: 'user', content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const conversationHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      const result = await runProfileIntake({
        message: input,
        history: conversationHistory,
      });

      setMessages((prev) => [...prev, { role: 'assistant', content: result.reply }]);
      
      if (result.profilePartial) {
        const updatedProfile = { ...profile, ...result.profilePartial };
        setProfile(updatedProfile);
      }
      
      if (result.profileComplete && result.profilePartial) {
        const finalProfile = { ...profile, ...result.profilePartial };
        setProfile(finalProfile);
        logEvent({ type: 'profile_updated', payload: { profile: finalProfile } });
        onComplete(finalProfile);
      }
    } catch (error) {
      console.error('Error with profile intake:', error);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto shadow-2xl">
      <CardHeader>
        <CardTitle className="font-headline text-2xl">Create Your Profile</CardTitle>
        <CardDescription>Chat with our AI assistant to build your job profile.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col h-[60vh]">
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-6">
            {messages.map((message, index) => (
              <div
                key={index}
                className={cn('flex items-start gap-3', {
                  'justify-end': message.role === 'user',
                })}
              >
                {message.role === 'assistant' && (
                  <Avatar className="w-8 h-8">
                    <AvatarFallback><Bot className="w-5 h-5" /></AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={cn('p-3 rounded-lg max-w-sm sm:max-w-md', {
                    'bg-primary text-primary-foreground': message.role === 'user',
                    'bg-muted': message.role === 'assistant',
                  })}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                </div>
                {message.role === 'user' && (
                  <Avatar className="w-8 h-8">
                    <AvatarFallback><User className="w-5 h-5" /></AvatarFallback>
                  </Avatar>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="flex items-start gap-3">
                 <Avatar className="w-8 h-8">
                    <AvatarFallback><Bot className="w-5 h-5" /></AvatarFallback>
                  </Avatar>
                <div className="bg-muted p-3 rounded-lg">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              </div>
            )}
             <div ref={messagesEndRef} />
          </div>
        </ScrollArea>
        <form onSubmit={handleSubmit} className="p-4 border-t">
          <div className="relative">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tell us about your experience..."
              className="pr-24"
              disabled={isLoading}
            />
            <Button type="submit" size="icon" className="absolute top-1/2 right-1 -translate-y-1/2 h-8 w-20" disabled={isLoading || !input.trim()}>
              <Send className="w-4 h-4 mr-2" />
              Send
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
