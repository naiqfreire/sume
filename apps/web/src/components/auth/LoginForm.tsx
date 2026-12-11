'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { defaultRouteFor, ROLE_LABELS, ROLES, type Role } from '@/lib/auth/roles';
import { useSession } from '@/lib/auth/session';
import { ApiError } from '@/services/api-client';

function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'E-mail, senha ou perfil inválidos.';
    return error.message;
  }
  return 'Não foi possível entrar. Tente novamente.';
}

export function LoginForm() {
  const { status, user, login } = useSession();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('FIELD_AGENT');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === 'authenticated' && user !== null) {
      router.replace(defaultRouteFor(user.role));
    }
  }, [status, user, router]);

  if (status === 'loading' || status === 'authenticated') {
    return <Spinner label="Verificando sessão…" fullScreen />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);

    try {
      const signedIn = await login({ email: email.trim(), password, role });
      router.replace(defaultRouteFor(signedIn.role));
    } catch (submitError) {
      setError(loginErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="mx-auto flex w-full max-w-md flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-text">
          Entrar no Sumé
        </h1>
        <p className="text-sm text-muted">
          Acesse a captura de campo e a auditoria técnica.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-card border border-danger bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField
          label="E-mail"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoFocus
          required
          disabled={submitting}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <TextField
          label="Senha"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          disabled={submitting}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <Select
          label="Perfil"
          name="role"
          required
          disabled={submitting}
          value={role}
          hint="O perfil precisa corresponder ao usuário cadastrado."
          onChange={(event) => setRole(event.target.value as Role)}
        >
          {ROLES.map((value) => (
            <option key={value} value={value}>
              {ROLE_LABELS[value]}
            </option>
          ))}
        </Select>

        <Button type="submit" loading={submitting} fullWidth>
          Entrar
        </Button>
      </form>

      <Link
        href="/"
        className="text-center text-sm font-medium text-primary underline-offset-2 hover:underline"
      >
        Voltar ao observatório
      </Link>
    </Card>
  );
}
