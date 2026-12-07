<?php

namespace App\Services;

class BeritaAcaraPdfAssetService
{
    public function __construct(
        private readonly DocumentQrCodeService $qrCodeService,
    ) {
    }

    public function enrich(array $data): array
    {
        $assets = [
            'hsrLogo' => public_path('images/kop2026/hsr-logo.png'),
            'isoLogo' => public_path('images/kop2026/iso-3-logo.png'),
            'medimageLogo' => public_path('images/kop2026/medimage-logo.png'),
            'medhisLogo' => public_path('images/kop2026/medhis-logo.png'),
            'mediserLogo' => public_path('images/kop2026/mediser-logo.png'),
            'mksLogo' => public_path('images/kop2026/mks-logo.png'),
            'uafLogo' => public_path('images/kop2026/uaf-logo.png'),
            'iafLogo' => public_path('images/kop2026/iaf-logo.png'),
            'watermark' => public_path('images/kop2026/hsr-logo.png'),
        ];

        foreach ($assets as $key => $path) {
            $data[$key] = $this->encodeImage($path);
        }

        $data['qrCode'] = $this->qrCodeService->toDataUri($data['nomor_surat'] ?? null);

        return $data;
    }

    private function encodeImage(string $path): string
    {
        if (!file_exists($path)) {
            return '';
        }

        return 'data:image/png;base64,' . base64_encode(file_get_contents($path));
    }
}
