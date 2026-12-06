import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, Wallet } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { getApiErrorMessage } from '@/lib/api';

const registerFormSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, 'O nome deve ter pelo menos 2 caracteres.'),
        email: z.string().trim().email('Informe um e-mail válido.'),
        password: z
            .string()
            .min(6, 'A senha deve ter pelo menos 6 caracteres.'),
        confirmPassword: z.string().min(1, 'Confirme sua senha.'),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: 'As senhas não conferem.',
        path: ['confirmPassword'],
    });

type RegisterFormValues = z.infer<typeof registerFormSchema>;

export function RegisterPage() {
    const { register: registerAccount } = useAuth();
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<RegisterFormValues>({
        resolver: zodResolver(registerFormSchema),
        defaultValues: {
            name: '',
            email: '',
            password: '',
            confirmPassword: '',
        },
    });

    async function onSubmit(values: RegisterFormValues) {
        try {
            await registerAccount({
                name: values.name,
                email: values.email,
                password: values.password,
            });
            toast.success('Conta criada com sucesso!');
            navigate('/', { replace: true });
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Não foi possível criar a conta.'));
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
            <div className="w-full max-w-md space-y-6">
                <div className="flex flex-col items-center gap-2 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                        <Wallet className="h-5 w-5" />
                    </div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Controle Financeiro
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Crie sua conta individual — você poderá vincular sua família depois nas configurações
                    </p>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-xl">Criar conta</CardTitle>
                        <CardDescription>
                            Preencha seus dados para começar a organizar suas finanças.
                        </CardDescription>
                    </CardHeader>

                    <form onSubmit={handleSubmit(onSubmit)} noValidate>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="name">Nome</Label>
                                <Input
                                    id="name"
                                    type="text"
                                    autoComplete="name"
                                    placeholder="Seu nome"
                                    aria-invalid={Boolean(errors.name)}
                                    {...register('name')}
                                />
                                {errors.name && (
                                    <p className="text-xs text-destructive">
                                        {errors.name.message}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="email">E-mail</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="seu@email.com"
                                    aria-invalid={Boolean(errors.email)}
                                    {...register('email')}
                                />
                                {errors.email && (
                                    <p className="text-xs text-destructive">
                                        {errors.email.message}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password">Senha</Label>
                                <div className="relative">
                                    <Input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        placeholder="Mínimo 6 caracteres"
                                        className="pr-10"
                                        aria-invalid={Boolean(errors.password)}
                                        {...register('password')}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                                        tabIndex={-1}
                                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                                    >
                                        {showPassword ? (
                                            <EyeOff className="h-4 w-4" />
                                        ) : (
                                            <Eye className="h-4 w-4" />
                                        )}
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="text-xs text-destructive">
                                        {errors.password.message}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="confirmPassword">Confirmar senha</Label>
                                <Input
                                    id="confirmPassword"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    placeholder="Repita a senha"
                                    aria-invalid={Boolean(errors.confirmPassword)}
                                    {...register('confirmPassword')}
                                />
                                {errors.confirmPassword && (
                                    <p className="text-xs text-destructive">
                                        {errors.confirmPassword.message}
                                    </p>
                                )}
                            </div>
                        </CardContent>

                        <CardFooter className="mt-4 flex flex-col gap-4">
                            <Button type="submit" className="w-full" disabled={isSubmitting}>
                                {isSubmitting && (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                {isSubmitting ? 'Criando conta...' : 'Criar conta'}
                            </Button>

                            <p className="text-center text-sm text-muted-foreground">
                                Já possui uma conta?{' '}
                                <Link
                                    to="/login"
                                    className="font-medium text-primary underline-offset-4 hover:underline"
                                >
                                    Fazer login
                                </Link>
                            </p>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </div>
    );
}