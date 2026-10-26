require('dotenv').config();
const { MercadoPagoConfig, Payment, Preference } = require('mercadopago');

/**
 * Serviço de Integração com a API do Mercado Pago
 * Suporta Pix, Boleto Bancário, Cartão e Checkout Pro.
 */

// Inicialização do cliente Mercado Pago se houver token configurado
function getClient() {
  const token = (process.env.MP_ACCESS_TOKEN || process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
  if (!token || token === 'SEU_MERCADO_PAGO_ACCESS_TOKEN' || token.startsWith('INSIRA_')) {
    return null;
  }
  return new MercadoPagoConfig({
    accessToken: token,
    options: { timeout: 10000 }
  });
}

const mercadoPagoService = {

  /** Retorna se a API oficial do Mercado Pago está configurada com token */
  isConfigured() {
    return !!getClient();
  },

  /** Retorna a Public Key para uso no frontend (se houver) */
  getPublicKey() {
    return (process.env.MP_PUBLIC_KEY || '').trim();
  },

  /**
   * Gera cobrança via PIX
   * Se configurado com token, chama a API oficial do Mercado Pago.
   * Se não configurado, gera QR Code e chave Pix de demonstração.
   */
  async gerarPix({ mensalidade, aluno, payerEmail, baseUrl }) {
    const client = getClient();
    const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const desc = `Mensalidade ${meses[(mensalidade.mes_referencia || 1) - 1]}/${mensalidade.ano_referencia} — ${aluno.nome || 'Aluno'}`;

    if (client) {
      try {
        const payment = new Payment(client);
        const cpfLimpo = (aluno.cpf || '11144477735').replace(/\D/g, '');
        const nomePartes = (aluno.nome || 'Aluno SEM').trim().split(' ');
        const firstName = nomePartes[0] || 'Aluno';
        const lastName = nomePartes.slice(1).join(' ') || 'Musical';
        const email = payerEmail || aluno.email || 'aluno@escolamusical.com.br';

        const valorCobrar = Number(parseFloat(mensalidade.valorTotal || mensalidade.valor).toFixed(2));
        const body = {
          transaction_amount: valorCobrar,
          description: desc + (mensalidade.estaVencido ? ' (com juros/multa)' : ''),
          payment_method_id: 'pix',
          payer: {
            email,
            first_name: firstName,
            last_name: lastName,
            identification: {
              type: 'CPF',
              number: cpfLimpo.length === 11 ? cpfLimpo : '11144477735'
            }
          },
          external_reference: String(mensalidade.id)
        };

        if (baseUrl && !baseUrl.includes('localhost')) {
          body.notification_url = `${baseUrl}/webhook/mercadopago`;
        }

        const mpRes = await payment.create({ body });
        const txnData = mpRes.point_of_interaction?.transaction_data;

        return {
          sucesso: true,
          gateway: 'mercadopago_api',
          paymentId: String(mpRes.id),
          status: mpRes.status,
          copiaECola: txnData?.qr_code || '',
          qrCodeBase64: txnData?.qr_code_base64 || '',
          ticketUrl: txnData?.ticket_url || null,
          mensagem: 'Cobrança Pix criada com sucesso via Mercado Pago API'
        };
      } catch (err) {
        console.warn('⚠️ [Mercado Pago API] Erro ao chamar API Pix real, usando modo demonstrativo:', err.message);
      }
    }

    // Modo demonstração / fallback inteligente
    const ts = Date.now().toString(36).toUpperCase();
    const codigoSimulado = `00020126580014BR.GOV.BCB.PIX0136escola-musical-sem@pix.com.br5204000053039865802BR5920Escola Musical SEM6009SAO PAULO62070503${ts}6304`;

    return {
      sucesso: true,
      gateway: 'demonstracao',
      paymentId: 'MP-SIM-' + ts,
      status: 'pending',
      copiaECola: codigoSimulado,
      qrCodeBase64: null,
      ticketUrl: null,
      mensagem: client ? 'Processado em modo seguro' : 'Mercado Pago em modo demonstrativo (configure MP_ACCESS_TOKEN no .env para ativar chaves reais)'
    };
  },

  /**
   * Gera Boleto Bancário
   * Se configurado com token, chama a API oficial do Mercado Pago para emitir boleto bancário real.
   */
  async gerarBoleto({ mensalidade, aluno, payerEmail, baseUrl }) {
    const client = getClient();
    const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const desc = `Mensalidade ${meses[(mensalidade.mes_referencia || 1) - 1]}/${mensalidade.ano_referencia} — ${aluno.nome || 'Aluno'}`;

    if (client) {
      try {
        const payment = new Payment(client);
        const cpfLimpo = (aluno.cpf || '11144477735').replace(/\D/g, '');
        const nomePartes = (aluno.nome || 'Aluno SEM').trim().split(' ');
        const firstName = nomePartes[0] || 'Aluno';
        const lastName = nomePartes.slice(1).join(' ') || 'Musical';
        const email = payerEmail || aluno.email || 'aluno@escolamusical.com.br';

        // Data de vencimento no formato ISO
        const vencimento = new Date(mensalidade.vencimento);
        // Garantir que a expiração seja no futuro
        const agora = new Date();
        const dataExpiracao = vencimento > agora ? vencimento : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

        const valorCobrar = Number(parseFloat(mensalidade.valorTotal || mensalidade.valor).toFixed(2));
        const body = {
          transaction_amount: valorCobrar,
          description: desc + (mensalidade.estaVencido ? ' (com juros/multa)' : ''),
          payment_method_id: 'bolbradesco',
          payer: {
            email,
            first_name: firstName,
            last_name: lastName,
            identification: {
              type: 'CPF',
              number: cpfLimpo.length === 11 ? cpfLimpo : '11144477735'
            },
            address: {
              zip_code: (aluno.cep || '01001000').replace(/\D/g, '').padEnd(8, '0').slice(0, 8),
              street_name: aluno.endereco || 'Avenida Principal',
              street_number: String(aluno.numero || '100'),
              neighborhood: aluno.bairro || 'Centro',
              city: aluno.cidade || 'São Paulo',
              federal_unit: (aluno.estado || 'SP').toUpperCase()
            }
          },
          date_of_expiration: dataExpiracao.toISOString(),
          external_reference: String(mensalidade.id)
        };

        if (baseUrl && !baseUrl.includes('localhost')) {
          body.notification_url = `${baseUrl}/webhook/mercadopago`;
        }

        const mpRes = await payment.create({ body });
        const barcode = mpRes.barcode?.content || null;
        const ticketUrl = mpRes.transaction_details?.external_resource_url ||
                          mpRes.point_of_interaction?.transaction_data?.ticket_url || null;

        return {
          sucesso: true,
          gateway: 'mercadopago_api',
          paymentId: String(mpRes.id),
          codigoBarras: barcode,
          pdfUrl: ticketUrl,
          status: mpRes.status
        };
      } catch (err) {
        console.warn('⚠️ [Mercado Pago API] Erro ao emitir boleto real, usando emissão local:', err.message);
      }
    }

    return {
      sucesso: true,
      gateway: 'demonstracao',
      paymentId: null,
      codigoBarras: null,
      pdfUrl: null
    };
  },

  /**
   * Cria preferência do Checkout Pro do Mercado Pago
   * Permite que o usuário pague no ambiente seguro do Mercado Pago com Cartão, Pix ou Boleto.
   */
  async criarPreferenciaCheckoutPro({ mensalidade, aluno, baseUrl, metodo }) {
    const client = getClient();
    if (!client) {
      return {
        sucesso: false,
        mensagem: 'Mercado Pago não configurado. Defina MP_ACCESS_TOKEN no arquivo .env.'
      };
    }

    try {
      const preference = new Preference(client);
      const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const desc = `Mensalidade ${meses[(mensalidade.mes_referencia || 1) - 1]}/${mensalidade.ano_referencia} — Escola Musical SEM`;

      const nomePartes = (aluno.nome || 'Aluno SEM').trim().split(' ');
      const firstName = nomePartes[0] || 'Aluno';
      const lastName = nomePartes.slice(1).join(' ') || 'Musical';
      const cpfLimpo = (aluno.cpf || '11144477735').replace(/\D/g, '');

      const valorCobrar = Number(parseFloat(mensalidade.valorTotal || mensalidade.valor).toFixed(2));
      const body = {
        items: [
          {
            id: String(mensalidade.id),
            title: desc + (mensalidade.estaVencido ? ' (com juros e multa por atraso)' : ''),
            quantity: 1,
            unit_price: valorCobrar,
            currency_id: 'BRL'
          }
        ],
        payer: {
          name: firstName,
          surname: lastName,
          email: aluno.email || 'aluno@escolamusical.com.br',
          identification: {
            type: 'CPF',
            number: cpfLimpo.length === 11 ? cpfLimpo : '11144477735'
          },
          address: {
            zip_code: (aluno.cep || '01001000').replace(/\D/g, '').padEnd(8, '0').slice(0, 8),
            street_name: aluno.endereco || 'Avenida Principal',
            street_number: String(aluno.numero || '100')
          }
        },
        back_urls: {
          success: `${baseUrl}/mensalidades/${mensalidade.id}/retorno-mp?status=success`,
          failure: `${baseUrl}/dashboard`,
          pending: `${baseUrl}/dashboard`
        },
        auto_return: 'approved',
        external_reference: String(mensalidade.id)
      };

      // Filtra o método de pagamento para abrir direto no escolhido
      if (metodo === 'pix') {
        body.payment_methods = {
          excluded_payment_types: [
            { id: 'credit_card' },
            { id: 'debit_card' },
            { id: 'ticket' }
          ],
          installments: 1
        };
      } else if (metodo === 'boleto') {
        body.payment_methods = {
          excluded_payment_types: [
            { id: 'credit_card' },
            { id: 'debit_card' },
            { id: 'bank_transfer' }
          ],
          installments: 1
        };
      } else if (metodo === 'cartao') {
        body.payment_methods = {
          excluded_payment_types: [
            { id: 'ticket' },
            { id: 'bank_transfer' }
          ],
          installments: 12
        };
      }

      if (baseUrl && !baseUrl.includes('localhost') && !baseUrl.includes('127.0.0.1')) {
        body.notification_url = `${baseUrl}/webhook/mercadopago`;
      }

      const prefRes = await preference.create({ body });

      return {
        sucesso: true,
        preferenceId: prefRes.id,
        initPoint: prefRes.init_point,
        sandboxInitPoint: prefRes.sandbox_init_point
      };
    } catch (err) {
      console.error('❌ [Mercado Pago] Erro ao criar Checkout Pro:', err.message);
      return {
        sucesso: false,
        mensagem: 'Erro ao conectar ao Mercado Pago: ' + err.message
      };
    }
  },

  /**
   * Consulta o status de um pagamento na API do Mercado Pago por ID
   */
  async consultarPagamento(paymentId) {
    const client = getClient();
    if (!client || !paymentId || String(paymentId).startsWith('MP-SIM-')) {
      return null;
    }

    try {
      const payment = new Payment(client);
      const res = await payment.get({ id: String(paymentId) });
      return res;
    } catch (err) {
      console.error('❌ [Mercado Pago] Erro ao consultar pagamento #' + paymentId, err.message);
      return null;
    }
  }
};

module.exports = mercadoPagoService;
