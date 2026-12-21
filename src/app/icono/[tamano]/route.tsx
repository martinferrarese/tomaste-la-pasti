import { ImageResponse } from 'next/og';

export async function GET(_request: Request, { params }: { params: Promise<{ tamano: string }> }) {
  const { tamano } = await params;
  const lado = tamano === '512' ? 512 : 192;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#e0447c',
        }}
      >
        <div
          style={{
            width: lado * 0.5,
            height: lado * 0.5,
            borderRadius: '50%',
            background: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{ width: lado * 0.34, height: lado * 0.34, borderRadius: '50%', background: '#f472a6' }}
          />
        </div>
      </div>
    ),
    { width: lado, height: lado },
  );
}
