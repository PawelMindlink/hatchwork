import { Rocket } from 'lucide-react';

export function Logo() {
  return (
    <div className="bg-primary rounded-lg p-2 flex items-center justify-center">
      <Rocket className="text-primary-foreground h-6 w-6" />
    </div>
  );
}
