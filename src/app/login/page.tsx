import Image from 'next/image';
import { Card, CardBody } from '@/components/ui/Card';
import { LoginForm } from './LoginForm';

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-50 via-white to-emerald-50 px-4 relative overflow-hidden">
      <div className="absolute top-20 right-0 w-[500px] h-[500px] bg-brand-200/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-emerald-200/20 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-sm relative">
        <div className="text-center mb-8">
          <Image
            src="/images/logo.png"
            alt="Fitotech"
            width={56}
            height={56}
            className="w-14 h-14 object-contain mx-auto mb-4"
            priority
          />
          <h1 className="font-display text-3xl font-bold text-gray-900">
            <span className="text-brand-800">Fitotech</span> CRM
          </h1>
          <p className="text-sm text-gray-500 mt-2">Sign in to continue</p>
        </div>
        <Card className="glass">
          <CardBody className="p-6 sm:p-8">
            <LoginForm />
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
