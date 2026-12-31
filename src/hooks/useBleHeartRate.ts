import { useCallback, useRef, useState } from 'react';

interface BluetoothRemoteGATTCharacteristicLike {
  startNotifications: () => Promise<unknown>;
  stopNotifications: () => Promise<unknown>;
  addEventListener: (
    type: string,
    listener: (event: Event) => void
  ) => void;
  value?: DataView;
}

interface BluetoothDeviceLike {
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryService: (service: number | string) => Promise<{
        getCharacteristic: (
          characteristic: number | string
        ) => Promise<BluetoothRemoteGATTCharacteristicLike>;
      }>;
    }>;
    disconnect: () => void;
  };
  addEventListener: (type: string, listener: () => void) => void;
}

export function useBleHeartRate() {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [currentHR, setCurrentHR] = useState<number | null>(null);
  const [hrSamples, setHrSamples] = useState<number[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const deviceRef = useRef<BluetoothDeviceLike | null>(null);
  const characteristicRef = useRef<BluetoothRemoteGATTCharacteristicLike | null>(null);

  const parseHeartRate = (value: DataView): number => {
    const flags = value.getUint8(0);
    const is16Bit = (flags & 0x01) !== 0;
    return is16Bit ? value.getUint16(1, true) : value.getUint8(1);
  };

  const connect = useCallback(async () => {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (options: {
          filters?: Array<{ services: Array<number | string> }>;
          acceptAllDevices?: boolean;
          optionalServices?: Array<number | string>;
        }) => Promise<BluetoothDeviceLike>;
      };
    };

    if (!nav.bluetooth) {
      setStatus('error');
      setMessage(
        'Tu navegador o dispositivo no soporta Web Bluetooth (en iOS Safari o Firefox no está disponible; en Android usa Chrome/Edge). Puedes continuar usando solo el GPS e introducir la FC media de OnWear Pro al finalizar.'
      );
      return;
    }

    try {
      setStatus('connecting');
      setMessage('Buscando reloj con servicio de Frecuencia Cardíaca (0x180D)...');

      const device = await nav.bluetooth.requestDevice({
        filters: [{ services: [0x180d] }],
        optionalServices: [0x180d],
      });

      deviceRef.current = device;
      setDeviceName(device.name || 'Reloj BLE');

      device.addEventListener('gattserverdisconnected', () => {
        setStatus('idle');
        setMessage('Conexión Bluetooth cerrada. Puedes seguir registrando con GPS.');
      });

      if (!device.gatt) {
        throw new Error('El dispositivo no expone servidor GATT.');
      }

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(0x180d);
      const characteristic = await service.getCharacteristic(0x2a37);
      characteristicRef.current = characteristic;

      characteristic.addEventListener('characteristicvaluechanged', (event: Event) => {
        const target = event.target as unknown as BluetoothRemoteGATTCharacteristicLike;
        if (!target.value) return;
        const bpm = parseHeartRate(target.value);
        if (bpm > 30 && bpm < 240) {
          setCurrentHR(bpm);
          setHrSamples((prev) => [...prev, bpm]);
        }
      });

      await characteristic.startNotifications();
      setStatus('connected');
      setMessage(`Conectado a ${device.name || 'monitor cardíaco BLE'}.`);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setStatus('error');

      if (errorMsg.toLowerCase().includes('cancel')) {
        setMessage(
          'Selección Bluetooth cancelada. Si tu reloj Tuyoma no aparece en la lista, es probable que use protocolo propietario con OnWear Pro en lugar del perfil estándar 0x180D. Puedes continuar solo con GPS.'
        );
      } else {
        setMessage(
          `No se pudo leer el pulso por BLE (${errorMsg}). Muchos relojes Tuyoma bloquean el servicio estándar 0x180D. Puedes seguir usando solo GPS y añadir la FC media de OnWear Pro al terminar.`
        );
      }
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      if (characteristicRef.current) {
        await characteristicRef.current.stopNotifications();
      }
    } catch {
      // ignore stopNotifications errors
    }
    if (deviceRef.current?.gatt?.connected) {
      deviceRef.current.gatt.disconnect();
    }
    setStatus('idle');
    setCurrentHR(null);
  }, []);

  const resetSamples = useCallback(() => {
    setHrSamples([]);
    setCurrentHR(null);
  }, []);

  const avgBleHR =
    hrSamples.length > 0
      ? Math.round(hrSamples.reduce((acc, v) => acc + v, 0) / hrSamples.length)
      : undefined;

  return {
    status,
    deviceName,
    currentHR,
    avgBleHR,
    sampleCount: hrSamples.length,
    message,
    connect,
    disconnect,
    resetSamples,
  };
}
