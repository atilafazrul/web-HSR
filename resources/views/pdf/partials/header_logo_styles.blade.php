/* Dompdf ignores object-fit / width:auto — use fixed aspect ratios + valign attrs. */
        /* Kop Surat HSR New 2026 (3 ISO: 45001, 9001, 27001) */
        .header-table {
            border-bottom: 3.5px solid #000 !important;
            margin-top: 0;
            margin-bottom: 6px;
            padding-bottom: 5px;
            width: 100%;
            border-collapse: collapse;
        }

        /* hsr-logo.png is 831x315 (~2.64:1) */
        .header-logo-hsr {
            width: 116px;
            height: 44px;
            max-width: none;
            border: 0;
            display: inline-block;
            vertical-align: middle;
        }

        /* iso-3-logo.png is 900x287 (~3.14:1) */
        .header-logo-iso {
            width: 154px;
            height: 49px;
            max-width: none;
            border: 0;
            display: inline-block;
            vertical-align: middle;
        }

        .logo-left {
            text-align: left;
            vertical-align: middle;
            padding: 0 4px 4px 0;
            width: 19%;
        }

        .logo-right {
            text-align: right;
            vertical-align: middle;
            padding: 0 0 4px 4px;
            width: 26%;
        }

        .company-info {
            text-align: center;
            vertical-align: middle;
            width: 55%;
            padding: 0 2px 4px 2px;
        }

        .company-name {
            font-family: "Times-Roman", "Times New Roman", Times, serif;
            font-size: 13.5pt;
            font-weight: bold;
            margin: 0 0 2px 0;
            letter-spacing: 0.2px;
            line-height: 1.12;
            color: #000;
            white-space: nowrap;
        }

        .address-info {
            font-family: "Times-Roman", "Times New Roman", Times, serif;
            font-size: 9pt;
            line-height: 1.25;
            color: #000;
        }

        .contact-info {
            font-family: "Times-Roman", "Times New Roman", Times, serif;
            font-size: 8.5pt;
            line-height: 1.25;
            color: #000;
        }

        .header-link {
            color: #0000EE;
            text-decoration: underline;
        }
