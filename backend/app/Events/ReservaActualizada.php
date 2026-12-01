<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ReservaActualizada implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public $reserva;
    public $accion;

    public function __construct($reserva, string $accion)
    {
        $this->reserva = $reserva;
        $this->accion = $accion;
    }

    public function broadcastOn(): array
    {
        return [
            new Channel('reservas'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'reserva.actualizada';
    }
}
