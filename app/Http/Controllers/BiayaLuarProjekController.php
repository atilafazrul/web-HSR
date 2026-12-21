<?php

namespace App\Http\Controllers;

use App\Models\DashboardBiaya;
use App\Models\Divisi;
use App\Models\ProjekKerja;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Shared\Date as ExcelDate;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Daftar & export biaya di luar projek (tabel dashboard_biayas), khusus super admin.
 */
class BiayaLuarProjekController extends Controller
{
    /** Tanggal di filter dan Excel memakai WIB, sedangkan database menyimpan waktu UTC. */
    private const ZONA = 'Asia/Jakarta';

    /** Nilai filter untuk catatan yang divisinya kosong */
    private const TANPA_DIVISI = '__kosong__';

    private const KATEGORI = [
        'jalan' => 'Biaya Jalan',
        'pengeluaran' => 'Pengeluaran',
        'reimbursment' => 'Reimbursment',
    ];

    private const PER_HALAMAN = 50;

    public function index(Request $request)
    {
        $this->pastikanSuperAdmin($request);
        $filter = $this->validasiFilter($request);

        $halaman = $this->query($filter)
            ->with('creator:id,name')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(self::PER_HALAMAN);

        return response()->json([
            'success' => true,
            'data' => [
                'items' => collect($halaman->items())->map(fn (DashboardBiaya $row) => $this->formatBaris($row)),
                'halaman' => $halaman->currentPage(),
                'jumlah_halaman' => $halaman->lastPage(),
                'ringkasan' => $this->ringkasan($filter),
                'daftar_divisi' => $this->daftarDivisi(),
            ],
        ]);
    }

    public function updateDivisi(Request $request, $id)
    {
        $this->pastikanSuperAdmin($request);

        $data = $request->validate([
            'divisi' => ['required', 'string', Rule::in($this->daftarDivisi())],
        ]);

        $row = DashboardBiaya::with('creator:id,name')->findOrFail($id);
        $row->update([
            'divisi' => $data['divisi'],
            'updated_by' => $request->user()->id,
        ]);

        return response()->json(['success' => true, 'data' => $this->formatBaris($row)]);
    }

    public function export(Request $request)
    {
        $this->pastikanSuperAdmin($request);
        $filter = $this->validasiFilter($request);

        $rows = $this->query($filter)
            ->with('creator:id,name')
            ->orderBy('created_at')
            ->orderBy('id')
            ->get();

        if ($rows->isEmpty()) {
            return response()->json([
                'success' => false,
                'message' => 'Tidak ada biaya luar projek untuk filter ini.',
            ], 422);
        }

        $spreadsheet = new Spreadsheet();
        $this->isiSheetRincian($spreadsheet->getActiveSheet(), $rows);
        $this->isiSheetRingkasan($spreadsheet->createSheet(), $filter);
        $spreadsheet->setActiveSheetIndex(0);

        $path = storage_path('app/temp/biaya-luar-projek-'.uniqid('', true).'.xlsx');
        if (! is_dir(dirname($path))) {
            mkdir(dirname($path), 0755, true);
        }
        (new Xlsx($spreadsheet))->save($path);
        $spreadsheet->disconnectWorksheets();

        $periode = ($filter['dari'] ?? 'awal').'_sd_'.($filter['sampai'] ?? Carbon::now(self::ZONA)->toDateString());

        return response()->download($path, "BIAYA_LUAR_PROJEK_{$periode}.xlsx")->deleteFileAfterSend(true);
    }

    private function pastikanSuperAdmin(Request $request): void
    {
        abort_unless(
            ($request->user()->role ?? null) === 'super_admin',
            403,
            'Hanya super admin yang bisa membuka daftar biaya luar projek.'
        );
    }

    private function validasiFilter(Request $request): array
    {
        return $request->validate([
            'dari' => 'nullable|date_format:Y-m-d',
            'sampai' => array_merge(
                ['nullable', 'date_format:Y-m-d'],
                $request->filled('dari') ? ['after_or_equal:dari'] : []
            ),
            'divisi' => 'nullable|string|max:100',
            'kategori' => ['nullable', Rule::in(array_keys(self::KATEGORI))],
            'lunas' => 'nullable|in:0,1',
            'q' => 'nullable|string|max:100',
        ], [
            'sampai.after_or_equal' => 'Tanggal akhir tidak boleh sebelum tanggal awal.',
        ]);
    }

    private function query(array $filter): Builder
    {
        $query = DashboardBiaya::query();

        if (! empty($filter['dari'])) {
            $query->where('created_at', '>=', Carbon::parse($filter['dari'], self::ZONA)->startOfDay()->utc());
        }
        if (! empty($filter['sampai'])) {
            $query->where('created_at', '<', Carbon::parse($filter['sampai'], self::ZONA)->addDay()->startOfDay()->utc());
        }

        $divisi = trim((string) ($filter['divisi'] ?? ''));
        if ($divisi === self::TANPA_DIVISI) {
            $query->whereRaw("TRIM(COALESCE(divisi, '')) = ''");
        } elseif ($divisi !== '') {
            $query->whereRaw('LOWER(TRIM(divisi)) = ?', [mb_strtolower($divisi)]);
        }

        if (! empty($filter['kategori'])) {
            $query->where('kategori', $filter['kategori']);
        }
        if (isset($filter['lunas'])) {
            $query->where('is_lunas', $filter['lunas'] === '1');
        }

        $cari = trim((string) ($filter['q'] ?? ''));
        if ($cari !== '') {
            $like = '%'.addcslashes($cari, '%_\\').'%';
            $query->where(fn (Builder $q) => $q
                ->where('keterangan', 'like', $like)
                ->orWhereHas('creator', fn (Builder $u) => $u->where('name', 'like', $like)));
        }

        return $query;
    }

    private function ringkasan(array $filter): array
    {
        $rows = $this->query($filter)
            ->toBase()
            ->selectRaw("TRIM(COALESCE(divisi, '')) as nama_divisi, kategori, COUNT(*) as jumlah, SUM(nominal) as total")
            ->groupByRaw("TRIM(COALESCE(divisi, '')), kategori")
            ->get();

        $perKategori = fn (Collection $items) => collect(self::KATEGORI)
            ->map(fn ($label, $key) => (float) $items->where('kategori', $key)->sum('total'))
            ->all();

        return [
            'jumlah' => (int) $rows->sum('jumlah'),
            'total' => (float) $rows->sum('total'),
            'per_kategori' => $perKategori($rows),
            'per_divisi' => $rows->groupBy('nama_divisi')
                ->map(fn (Collection $items, $divisi) => [
                    'divisi' => $divisi !== '' ? $divisi : null,
                    'jumlah' => (int) $items->sum('jumlah'),
                    'total' => (float) $items->sum('total'),
                    'per_kategori' => $perKategori($items),
                ])
                ->sortByDesc('total')
                ->values()
                ->all(),
        ];
    }

    private function daftarDivisi(): array
    {
        return Divisi::query()->pluck('name')
            ->concat(ProjekKerja::query()->toBase()->distinct()->pluck('divisi'))
            ->concat(User::query()->toBase()->distinct()->pluck('divisi'))
            ->map(fn ($nama) => trim((string) $nama))
            ->filter()
            ->unique(fn ($nama) => mb_strtolower($nama))
            ->sort()
            ->values()
            ->all();
    }

    private function formatBaris(DashboardBiaya $row): array
    {
        return [
            'id' => $row->id,
            'tanggal' => $row->created_at?->toIso8601String(),
            'divisi' => trim((string) $row->divisi) ?: null,
            'kategori' => $row->kategori,
            'keterangan' => (string) $row->keterangan,
            'nominal' => (float) $row->nominal,
            'oleh' => $row->creator?->name,
            'is_lunas' => $row->is_lunas,
            'photo_urls' => $row->photo_urls,
        ];
    }

    private function isiSheetRincian(Worksheet $sheet, Collection $rows): void
    {
        $sheet->setTitle('Rincian');
        $judul = ['No', 'Tanggal', 'Divisi', 'Kategori', 'Keterangan', 'Nominal', 'Diinput oleh', 'Status', 'Tanggal lunas', 'Jumlah foto'];
        $sheet->fromArray($judul, null, 'A1');

        $tanggalExcel = fn ($waktu) => $waktu ? ExcelDate::PHPToExcel($waktu->copy()->setTimezone(self::ZONA)->startOfDay()) : null;

        $baris = 2;
        foreach ($rows as $i => $row) {
            $sheet->setCellValue("A{$baris}", $i + 1);
            $sheet->setCellValue("B{$baris}", $tanggalExcel($row->created_at));
            // Teks ditulis eksplisit supaya isian seperti "=..." tidak dibaca Excel sebagai rumus.
            $sheet->setCellValueExplicit("C{$baris}", trim((string) $row->divisi) ?: 'Tanpa Divisi', DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("D{$baris}", self::KATEGORI[$row->kategori] ?? (string) $row->kategori, DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("E{$baris}", (string) $row->keterangan, DataType::TYPE_STRING);
            $sheet->setCellValue("F{$baris}", (float) $row->nominal);
            $sheet->setCellValueExplicit("G{$baris}", $row->creator?->name ?? '-', DataType::TYPE_STRING);
            $sheet->setCellValue("H{$baris}", $row->is_lunas ? 'Lunas' : 'Belum lunas');
            $sheet->setCellValue("I{$baris}", $tanggalExcel($row->lunas_at));
            $sheet->setCellValue("J{$baris}", count($row->photo_urls));
            $baris++;
        }

        $akhir = $baris - 1;
        $sheet->setCellValue("E{$baris}", 'TOTAL');
        // SUBTOTAL ikut menyesuaikan saat baris disaring di Excel.
        $sheet->setCellValue("F{$baris}", "=SUBTOTAL(9,F2:F{$akhir})");
        $sheet->getStyle("A{$baris}:J{$baris}")->getFont()->setBold(true);

        $sheet->getStyle("B2:B{$akhir}")->getNumberFormat()->setFormatCode('dd/mm/yyyy');
        $sheet->getStyle("I2:I{$akhir}")->getNumberFormat()->setFormatCode('dd/mm/yyyy');
        $sheet->getStyle("F2:F{$baris}")->getNumberFormat()->setFormatCode('#,##0');
        $sheet->getStyle("E2:E{$akhir}")->getAlignment()->setWrapText(true);
        $sheet->getStyle("A2:J{$akhir}")->getAlignment()->setVertical(Alignment::VERTICAL_TOP);
        $sheet->setAutoFilter("A1:J{$akhir}");
        $sheet->freezePane('A2');
        $this->gayaJudul($sheet, 'A1:J1');

        foreach (['A' => 6, 'B' => 12, 'C' => 15, 'D' => 15, 'E' => 50, 'F' => 17, 'G' => 24, 'H' => 13, 'I' => 14, 'J' => 12] as $kolom => $lebar) {
            $sheet->getColumnDimension($kolom)->setWidth($lebar);
        }
    }

    private function isiSheetRingkasan(Worksheet $sheet, array $filter): void
    {
        $sheet->setTitle('Ringkasan');
        $ringkasan = $this->ringkasan($filter);

        $sheet->setCellValue('A1', 'BIAYA DI LUAR PROJEK');
        $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(14);

        $divisi = $filter['divisi'] ?? '';
        $info = [
            'Periode' => ($filter['dari'] ?? 'Awal').' s.d. '.($filter['sampai'] ?? 'sekarang'),
            'Divisi' => $divisi === self::TANPA_DIVISI ? 'Tanpa Divisi' : ($divisi ?: 'Semua'),
            'Kategori' => self::KATEGORI[$filter['kategori'] ?? ''] ?? 'Semua',
            'Status' => match ($filter['lunas'] ?? null) {
                '1' => 'Lunas',
                '0' => 'Belum lunas',
                default => 'Semua',
            },
            'Pencarian' => ($filter['q'] ?? '') ?: '-',
        ];
        $baris = 2;
        foreach ($info as $label => $isi) {
            $sheet->setCellValue("A{$baris}", $label);
            $sheet->setCellValueExplicit("B{$baris}", $isi, DataType::TYPE_STRING);
            $baris++;
        }

        $baris++;
        $sheet->fromArray(array_merge(['Divisi', 'Jumlah catatan'], array_values(self::KATEGORI), ['Total']), null, "A{$baris}");
        $this->gayaJudul($sheet, "A{$baris}:F{$baris}");

        $awal = $baris + 1;
        foreach ($ringkasan['per_divisi'] as $row) {
            $baris++;
            $sheet->setCellValueExplicit("A{$baris}", $row['divisi'] ?? 'Tanpa Divisi', DataType::TYPE_STRING);
            $sheet->fromArray(array_merge([$row['jumlah']], array_values($row['per_kategori'])), null, "B{$baris}", true);
            $sheet->setCellValue("F{$baris}", "=SUM(C{$baris}:E{$baris})");
        }

        $akhir = $baris;
        $baris++;
        $sheet->setCellValue("A{$baris}", 'TOTAL');
        foreach (['B', 'C', 'D', 'E', 'F'] as $kolom) {
            $sheet->setCellValue("{$kolom}{$baris}", "=SUM({$kolom}{$awal}:{$kolom}{$akhir})");
        }
        $sheet->getStyle("A{$baris}:F{$baris}")->getFont()->setBold(true);
        $sheet->getStyle("B{$awal}:F{$baris}")->getNumberFormat()->setFormatCode('#,##0');

        foreach (['A' => 18, 'B' => 26, 'C' => 18, 'D' => 18, 'E' => 18, 'F' => 18] as $kolom => $lebar) {
            $sheet->getColumnDimension($kolom)->setWidth($lebar);
        }
    }

    private function gayaJudul(Worksheet $sheet, string $range): void
    {
        $style = $sheet->getStyle($range);
        $style->getFont()->setBold(true)->getColor()->setARGB('FFFFFFFF');
        $style->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setARGB('FF4F46E5');
    }
}
