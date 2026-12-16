import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  KNOWN_TESTNET_CONTRACTS,
  LATEST_TESTNET_DEPLOYMENT,
  findDeploymentByContractId,
  formatShortAddress,
  getContractExplorerUrl,
  isValidContractId,
  isValidStellarPublicKey,
  type LiveSorobanSnapshot,
} from '../lib/sorobanClient';
import { FREIGHTER_INSTALL_URL, FRIENDBOT_TESTNET_URL } from '../lib/stellarWallet';
import type { SorobanQueryParams } from '../hooks/useSorobanState';
import type { StellarWalletState } from '../hooks/useStellarWallet';

interface TestnetStatusBarProps {
  snapshot: LiveSorobanSnapshot;
  query: SorobanQueryParams;
  loading: boolean;
  isCustomContract: boolean;
  wallet: StellarWalletState;
  onRefresh: () => void;
  onUpdateQuery: (next: Partial<SorobanQueryParams>) => void;
  onResetContract: () => void;
  onOpenPayment?: () => void;
}

export function TestnetStatusBar({
  snapshot,
  query,
  loading,
  isCustomContract,
  wallet,
  onRefresh,
  onUpdateQuery,
  onResetContract,
  onOpenPayment,
}: TestnetStatusBarProps) {
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedWallet, setCopiedWallet] = useState<boolean>(false);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [contractInput, setContractInput] = useState<string>(query.contractId);
  const [orgInput, setOrgInput] = useState<string>(query.organizerAddress);
  const [attInput, setAttInput] = useState<string>(query.attendeeAddress);
  const [eventInput, setEventInput] = useState<string>(String(query.eventId));
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setContractInput(query.contractId);
    setOrgInput(query.organizerAddress);
    setAttInput(query.attendeeAddress);
    setEventInput(String(query.eventId));
  }, [query.contractId, query.organizerAddress, query.attendeeAddress, query.eventId]);

  const isLive = snapshot.dataSource === 'live_rpc';
  const isInspectingConnectedWallet =
    wallet.status === 'connected' &&
    Boolean(wallet.address) &&
    query.organizerAddress === wallet.address &&
    query.attendeeAddress === wallet.address;

  const handleCopyContract = async () => {
    try {
      await navigator.clipboard.writeText(snapshot.contractId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyWallet = async () => {
    if (!wallet.address) return;
    try {
      await navigator.clipboard.writeText(wallet.address);
      setCopiedWallet(true);
      setTimeout(() => setCopiedWallet(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleUseConnectedWallet = (target: 'both' | 'organizer' | 'attendee' = 'both') => {
    if (!wallet.address) return;
    setValidationError(null);
    if (target === 'both') {
      setOrgInput(wallet.address);
      setAttInput(wallet.address);
      onUpdateQuery({
        organizerAddress: wallet.address,
        attendeeAddress: wallet.address,
      });
    } else if (target === 'organizer') {
      setOrgInput(wallet.address);
      onUpdateQuery({ organizerAddress: wallet.address });
    } else {
      setAttInput(wallet.address);
      onUpdateQuery({ attendeeAddress: wallet.address });
    }
  };

  const handleApplyQuery = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedContract = contractInput.trim();
    const trimmedOrg = orgInput.trim();
    const trimmedAtt = attInput.trim();
    const parsedEventId = Number(eventInput);

    if (!isValidContractId(trimmedContract)) {
      setValidationError('El Contract ID debe ser una dirección Soroban C... válida de 56 caracteres.');
      return;
    }
    if (!isValidStellarPublicKey(trimmedOrg)) {
      setValidationError('La dirección del organizador debe ser una clave pública Stellar G... válida de 56 caracteres.');
      return;
    }
    if (!isValidStellarPublicKey(trimmedAtt)) {
      setValidationError('La dirección del asistente debe ser una clave pública Stellar G... válida de 56 caracteres.');
      return;
    }
    if (!Number.isInteger(parsedEventId) || parsedEventId <= 0) {
      setValidationError('El ID de evento debe ser un número entero positivo.');
      return;
    }

    setValidationError(null);
    const contractChanged = trimmedContract !== query.contractId;
    const eventUnchanged = parsedEventId === query.eventId;
    const targetEventId =
      contractChanged && eventUnchanged
        ? (findDeploymentByContractId(trimmedContract)?.defaultEventId ?? parsedEventId)
        : parsedEventId;

    onUpdateQuery({
      contractId: trimmedContract,
      organizerAddress: trimmedOrg,
      attendeeAddress: trimmedAtt,
      eventId: targetEventId,
    });
    setInspectorOpen(false);
  };

  const handleSelectPreset = (contractId: string, defaultEventId: number) => {
    setValidationError(null);
    setContractInput(contractId);
    setEventInput(String(defaultEventId));
    onUpdateQuery({ contractId, eventId: defaultEventId });
  };

  const formattedSync = snapshot.lastSyncedAt
    ? snapshot.lastSyncedAt.slice(11, 19) + ' UTC'
    : loading
      ? 'Sincronizando…'
      : 'Pendiente';

  const activeDeployment = findDeploymentByContractId(snapshot.contractId);

  return (
    <section
      aria-label="Estado de Stellar Testnet RPC y billetera"
      className="mb-5 border-b border-hairline/80 pb-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Essential single-line telemetry only */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] font-medium ${
              loading && !snapshot.lastSyncedAt
                ? 'text-ink-secondary'
                : isLive
                  ? 'text-[#15803D]'
                  : 'text-[#B45309]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                loading && !snapshot.lastSyncedAt
                  ? 'bg-ink-muted animate-pulse'
                  : isLive
                    ? 'bg-[#15803D]'
                    : 'bg-[#B45309]'
              }`}
            />
            {loading && !snapshot.lastSyncedAt
              ? 'Conectando RPC…'
              : isLive
                ? 'Testnet RPC en vivo'
                : 'Vista previa / Respaldo'}
          </span>

          <span className="text-hairline" aria-hidden="true">·</span>

          <span
            title={snapshot.contractId}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-ink-primary tabular-nums"
          >
            <span>{activeDeployment ? activeDeployment.version : formatShortAddress(snapshot.contractId)}</span>
            {isCustomContract && (
              <>
                <span className="border border-[#D9BE7B] bg-[#FBF3DF] px-1 text-[9px] uppercase text-[#7A5410]">
                  Personalizado
                </span>
                <button
                  type="button"
                  onClick={onResetContract}
                  className="font-mono text-[10px] text-[#7A5410] underline underline-offset-2 hover:text-ink-primary"
                  title={`Volver al contrato Testnet predeterminado ${LATEST_TESTNET_DEPLOYMENT.version}`}
                >
                  Restablecer {LATEST_TESTNET_DEPLOYMENT.version}
                </button>
              </>
            )}
          </span>

          <span className="text-hairline" aria-hidden="true">·</span>

          <span className="font-mono text-[11px] text-ink-secondary tabular-nums">
            Evento #{query.eventId}
          </span>
        </div>

        {/* Right: Clear Sync action + Testnet Pay + Connect Wallet + clean disclosure for contract/RPC tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          {wallet.status !== 'connected' && (
            <button
              type="button"
              onClick={() => void wallet.connect('header')}
              disabled={wallet.status === 'connecting'}
              className="inline-flex items-center gap-1.5 border border-ink-primary bg-ink-primary px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.05em] font-medium text-paper transition hover:bg-ink-secondary disabled:opacity-50"
            >
              <Wallet className="h-3 w-3" />
              {wallet.status === 'connecting' ? 'Conectando…' : 'Conectar billetera'}
            </button>
          )}

          {onOpenPayment && (
            <button
              type="button"
              onClick={onOpenPayment}
              className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.05em] font-medium text-[#1C5542] transition hover:border-[#1C5542]"
              title="Enviar un pago XLM en Stellar Testnet vía Freighter (memo SHIP-S97KF8)"
            >
              <Send className="h-3 w-3" />
              Pagar Testnet
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 border border-hairline bg-white px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.05em] text-ink-primary transition hover:border-ink-primary disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Sincronizando…' : 'Sincronizar'}
          </button>

          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            aria-expanded={inspectorOpen}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.05em] transition ${
              inspectorOpen
                ? 'bg-muted font-medium text-ink-primary'
                : 'text-ink-muted hover:bg-muted/60 hover:text-ink-primary'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>Contrato y RPC</span>
            <ChevronDown
              className={`h-3 w-3 transition-transform ${inspectorOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Connected Stellar Wallet & Testnet XLM Balance Strip */}
      {wallet.status === 'connected' && wallet.address && (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-hairline pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-2 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#1C5542]">
              <Wallet className="h-3 w-3" />
              Freighter
            </span>

            {/* Connected Public Address (truncated + copy + full tooltip) */}
            <div
              title={wallet.address}
              className="inline-flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] text-ink-primary"
            >
              <span className="text-[10px] uppercase tracking-[0.06em] text-ink-muted">Dirección</span>
              <span className="font-medium">{formatShortAddress(wallet.address)}</span>
              <button
                type="button"
                onClick={handleCopyWallet}
                title={`Copiar ${wallet.address}`}
                className="ml-0.5 inline-flex items-center gap-1 text-ink-muted transition hover:text-ink-primary"
              >
                {copiedWallet ? (
                  <>
                    <Check className="h-3 w-3 text-[#1C5542]" />
                    <span className="text-[10px] text-[#1C5542]">Copiado</span>
                  </>
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>

            {/* Live Testnet XLM Balance */}
            <div className="inline-flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] text-ink-primary tabular-nums">
              <span className="text-[10px] uppercase tracking-[0.06em] text-ink-muted">Saldo</span>
              {wallet.balanceLoading ? (
                <span className="text-ink-secondary">Consultando XLM…</span>
              ) : wallet.balanceError ? (
                <span className="text-[#8A2222]" title={wallet.balanceError}>
                  Horizon no disponible
                </span>
              ) : wallet.balance ? (
                wallet.balance.funded ? (
                  <span className="font-semibold text-[#1C5542]">{wallet.balance.xlm} XLM</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#7A5410]">
                    <span>0.00 XLM · Sin fondos Testnet</span>
                    <a
                      href={FRIENDBOT_TESTNET_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2 hover:text-ink-primary"
                      title="Fondear esta dirección Testnet con Stellar Friendbot"
                    >
                      Fondear con Friendbot
                    </a>
                  </span>
                )
              ) : (
                <span className="text-ink-muted">—</span>
              )}
              <button
                type="button"
                onClick={() => void wallet.refreshBalance()}
                disabled={wallet.balanceLoading}
                title="Actualizar saldo XLM de Testnet desde Horizon"
                className="ml-0.5 text-ink-muted transition hover:text-ink-primary disabled:opacity-40"
              >
                <RefreshCw
                  className={`h-3 w-3 ${wallet.balanceLoading ? 'animate-spin' : ''}`}
                />
              </button>
            </div>

            {/* Network Mismatch Warning + Switch to Testnet / Re-check */}
            {wallet.isNetworkMismatch && (
              <div className="inline-flex flex-wrap items-center gap-1.5 border border-[#D9BE7B] bg-[#FBF3DF] px-2.5 py-1 font-mono text-[10px] text-[#7A5410]">
                <AlertTriangle className="h-3 w-3 shrink-0" />
                <span className="uppercase tracking-[0.06em]">
                  Billetera en {wallet.network || 'DESCONOCIDA'}
                </span>
                <button
                  type="button"
                  disabled={wallet.networkChecking}
                  onClick={() => void wallet.requestSwitchToTestnet()}
                  className="border border-[#7A5410]/40 bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#7A5410] transition hover:border-ink-primary hover:text-ink-primary disabled:opacity-50"
                >
                  {wallet.networkChecking ? 'Verificando…' : 'Cambiar a Testnet'}
                </button>
                <button
                  type="button"
                  disabled={wallet.networkChecking}
                  onClick={() => void wallet.refreshNetwork()}
                  className="underline underline-offset-2 hover:text-ink-primary disabled:opacity-50"
                >
                  Re-verificar
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleUseConnectedWallet('both')}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] transition ${
                isInspectingConnectedWallet
                  ? 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                  : 'border-hairline bg-paper text-ink-primary hover:border-ink-primary'
              }`}
              title="Inspeccionar tu dirección Stellar conectada en Consola, Pase y Registro"
            >
              <UserCheck className="h-3.5 w-3.5" />
              {isInspectingConnectedWallet ? 'Inspeccionando billetera' : 'Usar billetera conectada'}
            </button>

            <button
              type="button"
              onClick={wallet.disconnect}
              className="inline-flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary transition hover:border-[#8A2222] hover:text-[#8A2222]"
              title="Desconectar Freighter y volver al modo solo lectura"
            >
              <LogOut className="h-3.5 w-3.5" />
              Desconectar
            </button>
          </div>
        </div>
      )}

      {wallet.status === 'connected' && wallet.isNetworkMismatch && wallet.switchNetworkHint && (
        <p className="mt-2 border-t border-hairline/70 pt-2 text-xs text-[#7A5410]">
          {wallet.switchNetworkHint}
        </p>
      )}

      {/* Wallet Detection / Connection Feedback (scoped strictly to header connect actions) */}
      {(wallet.status === 'not_installed' || wallet.status === 'error') &&
        wallet.errorMessage &&
        wallet.errorScope === 'header' && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5 font-mono text-[11px] text-[#7A5410]">
          <div className="flex flex-wrap items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{wallet.errorMessage}</span>
            {wallet.status === 'not_installed' && (
              <a
                href={FREIGHTER_INSTALL_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 border border-[#D9BE7B] bg-[#FBF3DF] px-2 py-0.5 text-[10px] uppercase tracking-[0.06em] text-[#7A5410] hover:border-ink-primary hover:text-ink-primary"
              >
                Instalar Freighter
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={wallet.dismissError}
            aria-label="Cerrar aviso de billetera"
            className="text-ink-muted hover:text-ink-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {snapshot.error && (
        <p className="mt-2 border-t border-hairline pt-2 font-mono text-[11px] text-[#7A5410]">
          Respaldo RPC activo ({snapshot.error}). Mostrando vista previa curada hasta que responda Testnet RPC.
        </p>
      )}

      {inspectorOpen && (
        <form
          onSubmit={handleApplyQuery}
          className="ledger-card-elevated mt-3 space-y-4 p-4"
        >
          {/* Active Contract Details, Copy, Explorer & Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline/70 pb-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Contrato Activo
              </span>
              <span className="font-medium text-ink-primary" title={snapshot.contractId}>
                {formatShortAddress(snapshot.contractId)}
              </span>
              <button
                type="button"
                onClick={handleCopyContract}
                title={`Copiar Contract ID (${snapshot.contractId})`}
                className="inline-flex items-center gap-1 border border-hairline bg-paper px-2 py-0.5 text-[10px] text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-[#15803D]" />
                    <span className="text-[#15803D]">Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copiar ID</span>
                  </>
                )}
              </button>
              <a
                href={getContractExplorerUrl(snapshot.contractId)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 border border-hairline bg-paper px-2 py-0.5 text-[10px] text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
              >
                <span>Stellar Lab</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted tabular-nums">
                Sincronizado {formattedSync}
              </span>
              {isCustomContract && (
                <button
                  type="button"
                  onClick={onResetContract}
                  className="inline-flex items-center gap-1 border border-[#D9BE7B] bg-[#FBF3DF] px-2 py-0.5 font-mono text-[10px] text-[#7A5410] transition hover:border-ink-primary"
                  title={`Volver al contrato Testnet predeterminado ${LATEST_TESTNET_DEPLOYMENT.version}`}
                >
                  <RotateCcw className="h-3 w-3" />
                  Restablecer {LATEST_TESTNET_DEPLOYMENT.version}
                </button>
              )}
            </div>
          </div>

          {/* Preset Contract Switcher (persisted in localStorage, zero redeploy needed) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted mr-1">
                Despliegues Testnet:
              </span>
              {KNOWN_TESTNET_CONTRACTS.map((preset) => {
                const active = query.contractId === preset.contractId;
                return (
                  <button
                    key={preset.contractId}
                    type="button"
                    onClick={() => handleSelectPreset(preset.contractId, preset.defaultEventId)}
                    className={`border px-2.5 py-1 font-mono text-[11px] transition ${
                      active
                        ? 'border-ink-primary bg-muted font-medium text-ink-primary'
                        : 'border-hairline bg-paper text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {wallet.status === 'connected' && wallet.address && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  Billetera conectada:
                </span>
                <button
                  type="button"
                  onClick={() => handleUseConnectedWallet('organizer')}
                  className="border border-hairline bg-paper px-2 py-0.5 font-mono text-[10px] text-ink-primary hover:border-ink-primary"
                >
                  Usar como Organizador
                </button>
                <button
                  type="button"
                  onClick={() => handleUseConnectedWallet('attendee')}
                  className="border border-hairline bg-paper px-2 py-0.5 font-mono text-[10px] text-ink-primary hover:border-ink-primary"
                >
                  Usar como Asistente
                </button>
                <button
                  type="button"
                  onClick={() => handleUseConnectedWallet('both')}
                  className="border border-ink-primary bg-ink-primary px-2 py-0.5 font-mono text-[10px] text-paper hover:bg-ink-secondary"
                >
                  Usar en ambos
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-ink-secondary">
                Contract ID (C…) · Guardado local
              </label>
              <input
                type="text"
                value={contractInput}
                onChange={(e) => setContractInput(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono text-xs text-ink-primary focus:border-ink-primary focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-ink-secondary">
                Organizador (G…)
              </label>
              <input
                type="text"
                value={orgInput}
                onChange={(e) => setOrgInput(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono text-xs text-ink-primary focus:border-ink-primary focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-ink-secondary">
                Asistente (G…)
              </label>
              <input
                type="text"
                value={attInput}
                onChange={(e) => setAttInput(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono text-xs text-ink-primary focus:border-ink-primary focus:outline-none"
              />
            </div>
            <div className="md:col-span-2 flex flex-col justify-between">
              <label className="block text-xs font-medium text-ink-secondary">
                ID Evento
              </label>
              <div className="mt-1.5 flex gap-1.5">
                <input
                  type="number"
                  min={1}
                  value={eventInput}
                  onChange={(e) => setEventInput(e.target.value)}
                  className="w-full border border-hairline bg-paper px-2.5 py-2 font-mono text-xs text-ink-primary focus:border-ink-primary focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center border border-ink-primary bg-ink-primary px-3 py-2 text-xs text-paper hover:bg-ink-secondary"
                  title="Consultar Stellar Testnet RPC"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {validationError && (
            <p className="font-mono text-[11px] text-[#8A2222]">{validationError}</p>
          )}
        </form>
      )}
    </section>
  );
}
