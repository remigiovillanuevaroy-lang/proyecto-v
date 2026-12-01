<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class ManagerApproval
{
    public function authorize(string $email, string $password): User
    {
        $approver = User::query()
            ->where('email', $email)
            ->where('active', true)
            ->first();

        if (
            ! $approver
            || ! Hash::check($password, $approver->password)
            || (! $approver->hasRole('Super Administrador') && ! $approver->hasRole('Administrador'))
        ) {
            throw ValidationException::withMessages([
                'autorizacion' => 'La autorización del administrador no es válida.',
            ]);
        }

        return $approver;
    }
}
