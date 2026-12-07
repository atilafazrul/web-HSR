<div class="footer">
    <table class="footer-table" border="0" cellpadding="0" cellspacing="0">
        <tr>
            <td class="footer-cell" width="25%" align="center" valign="middle">
                @if(!empty($medimageLogo))
                    <img src="{{ $medimageLogo }}" class="footer-logo-medimage" width="101" height="32" alt="MedImage RIS and PACS">
                @endif
            </td>
            <td class="footer-cell" width="25%" align="center" valign="middle">
                @if(!empty($medhisLogo))
                    <img src="{{ $medhisLogo }}" class="footer-logo-medhis" width="78" height="36" alt="MedHIS">
                @endif
            </td>
            <td class="footer-cell" width="25%" align="center" valign="middle">
                @if(!empty($mediserLogo))
                    <img src="{{ $mediserLogo }}" class="footer-logo-mediser" width="85" height="36" alt="MEDISER PROTECTION">
                @endif
            </td>
            <td class="footer-cell" width="25%" align="center" valign="middle">
                @if(!empty($mksLogo))
                    <img src="{{ $mksLogo }}" class="footer-logo-mks" width="91" height="34" alt="MKS SPORTS QUIZ">
                @endif
            </td>
        </tr>
        <tr>
            <td class="footer-cell-row2" width="25%" align="center" valign="middle">
                @if(!empty($qrCode))
                    <div class="footer-qr-wrap">
                        <img src="{{ $qrCode }}" class="footer-qr" width="28" height="28" alt="QR {{ $nomor_surat ?? '' }}">
                        <div class="footer-copyright-text">Copyright by PT.HSR</div>
                    </div>
                @endif
            </td>
            <td class="footer-cell-row2" width="25%" align="center" valign="middle">
                @if(!empty($uafLogo))
                    <img src="{{ $uafLogo }}" class="footer-logo-uaf" width="63" height="30" alt="UAF">
                @endif
            </td>
            <td class="footer-cell-row2" width="25%" align="center" valign="middle">
                @if(!empty($iafLogo))
                    <img src="{{ $iafLogo }}" class="footer-logo-iaf" width="52" height="33" alt="IAF">
                @endif
            </td>
            <td class="footer-cell-row2" width="25%" align="center" valign="middle">&nbsp;</td>
        </tr>
    </table>
</div>
