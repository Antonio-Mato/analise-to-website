<?php
/*
 * Contact form handler for analiseto.gr (PHP 7.4+).
 *
 * Before going live:
 *   1. Set FROM_ADDRESS to a mailbox on your own domain, so SPF/DKIM pass.
 *   2. Send a test message from the live site and confirm it arrives.
 * mail() only hands the message to the server's mail system; if the host's
 * delivery is unreliable, replace send_message() with SMTP (e.g. PHPMailer).
 *
 * Answers JSON to the page's script ({"ok": true} only when mail() accepted
 * the message) and a simple Greek HTML page when JavaScript is off.
 */
declare(strict_types=1);

const RECIPIENT = 'info@analiseto.gr';
const FROM_ADDRESS = 'no-reply@analiseto.gr';
const SITE_NAME = 'ΑΜ Ανάλυσέ το';
const SUBJECTS = [
    'Γενική ερώτηση',
    'Έναρξη επιχείρησης',
    'Εργασίες ΓΕΜΗ',
    'Λογιστική & φοροτεχνική υποστήριξη',
    'Μισθοδοσία & εργατικά',
    'Δημόσιο & φορολογικοί έλεγχοι',
    'Αναφορές προς τη Διοίκηση',
    'Διεθνή Λογιστικά Πρότυπα',
];

date_default_timezone_set('Europe/Athens');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function wants_json(): bool
{
    return stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;
}

function respond(bool $ok, int $status, string $message): void
{
    http_response_code($status);
    if (wants_json()) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $title = $ok ? 'Το μήνυμά σας στάλθηκε' : 'Το μήνυμα δεν στάλθηκε';
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="el"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<title>' . $title . ' | ' . SITE_NAME . '</title>'
        . '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Commissioner:wght@400..800&amp;display=swap">'
        . '<link rel="stylesheet" href="/assets/css/site.css"></head>'
        . '<body class="form-reply">'
        . '<h1>' . $title . '</h1>'
        . '<p>' . htmlspecialchars($message, ENT_QUOTES, 'UTF-8') . '</p>'
        . '<p><a href="/#epikoinonia">Επιστροφή στον ιστότοπο</a></p>'
        . '</body></html>';
    exit;
}

function text_length(string $value): int
{
    return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
}

function field(string $name): string
{
    $value = $_POST[$name] ?? '';
    return is_string($value) ? trim($value) : '';
}

function single_line(string $value): string
{
    return trim((string) preg_replace('/[\r\n\t]+/', ' ', $value));
}

function send_message(string $subject, string $body, string $replyTo): bool
{
    $headers = [
        'From: =?UTF-8?B?' . base64_encode(SITE_NAME) . '?= <' . FROM_ADDRESS . '>',
        'Reply-To: ' . $replyTo,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
    ];
    return mail(RECIPIENT, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\r\n", $headers));
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(false, 405, 'Η φόρμα δέχεται μόνο αποστολές μέσω του ιστότοπου.');
}

// Hidden field that people never see; automated spam tends to fill it.
if (field('website') !== '') {
    respond(false, 400, 'Το μήνυμα δεν στάλθηκε. Επικοινωνήστε μαζί μας στο 210 481 0111.');
}

$name = single_line(field('name'));
$email = single_line(field('email'));
$phone = single_line(field('phone'));
$subject = in_array(field('subject'), SUBJECTS, true) ? field('subject') : SUBJECTS[0];
$message = str_replace("\r\n", "\n", field('message'));

$errors = [];
if (text_length($name) < 2 || text_length($name) > 100) $errors[] = 'ονοματεπώνυμο';
if (text_length($email) > 160 || !filter_var($email, FILTER_VALIDATE_EMAIL)) $errors[] = 'email';
if ($phone !== '' && !preg_match('/^\+?[\d\s().-]{6,30}$/', $phone)) $errors[] = 'τηλέφωνο';
if (text_length(trim($message)) < 10 || text_length($message) > 5000) $errors[] = 'μήνυμα';
if (field('consent') !== 'yes') $errors[] = 'συγκατάθεση';

if ($errors) {
    respond(false, 422, 'Ελέγξτε τα πεδία: ' . implode(', ', $errors) . '.');
}

$body = "Νέο μήνυμα από τη φόρμα επικοινωνίας του analiseto.gr\n\n"
    . "Ονοματεπώνυμο: {$name}\n"
    . "Email: {$email}\n"
    . 'Τηλέφωνο: ' . ($phone !== '' ? $phone : '—') . "\n"
    . "Θέμα: {$subject}\n\n"
    . "Μήνυμα:\n{$message}\n\n"
    . '— Ελήφθη στις ' . date('d/m/Y H:i') . "\n";

if (!send_message('Μήνυμα από τον ιστότοπο: ' . $subject, $body, $email)) {
    respond(false, 500, 'Το μήνυμα δεν στάλθηκε. Δοκιμάστε ξανά ή επικοινωνήστε μαζί μας στο 210 481 0111 ή στο info@analiseto.gr.');
}

respond(true, 200, 'Το μήνυμά σας στάλθηκε. Θα επικοινωνήσουμε μαζί σας το συντομότερο δυνατό.');
