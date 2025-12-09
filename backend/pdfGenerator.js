const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

class PDFGenerator {
    constructor() {
        this.doc = new PDFDocument({ margin: 50 });
        this.yPosition = 50;
    }

    // Gerar cabeçalho do relatório
    addHeader(title, periodo) {
        // Logo (opcional - você pode adicionar uma imagem depois)
        this.doc
            .fillColor('#2c3e50')
            .fontSize(20)
            .font('Helvetica-Bold')
            .text('NextGen - Gestão de Avarias', 50, this.yPosition);
        
        this.yPosition += 30;
        
        // Título do relatório
        this.doc
            .fillColor('#3498db')
            .fontSize(16)
            .text(title, 50, this.yPosition);
        
        this.yPosition += 20;
        
        // Período
        this.doc
            .fillColor('#666666')
            .fontSize(10)
            .text(`Período: ${periodo.dataInicio} à ${periodo.dataFim}`, 50, this.yPosition);
        
        this.yPosition += 30;
        
        // Linha divisória
        this.doc
            .strokeColor('#cccccc')
            .lineWidth(1)
            .moveTo(50, this.yPosition)
            .lineTo(550, this.yPosition)
            .stroke();
        
        this.yPosition += 20;
    }

    // Adicionar cards de resumo
    addSummaryCards(totais, tipo = 'causas') {
        const cardWidth = 120;
        const cardHeight = 60;
        const spacing = 20;
        const startX = 50;
        
        const cards = tipo === 'causas' ? [
            { label: 'Total Avarias', value: totais.total_avarias || 0, color: '#3498db' },
            { label: 'Valor Perdas', value: `R$ ${parseFloat(totais.total_valor || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, color: '#e74c3c' },
            { label: 'Peças Avariadas', value: totais.total_pecas || 0, color: '#2ecc71' },
            { label: 'Causas Identificadas', value: totais.causas_count || 'N/A', color: '#f39c12' }
        ] : [
            { label: 'Total Perdas', value: `R$ ${parseFloat(totais.total_perdas || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, color: '#e74c3c' },
            { label: 'Avarias', value: totais.total_avarias || 0, color: '#3498db' },
            { label: 'Peças', value: totais.total_pecas_avariadas || 0, color: '#2ecc71' },
            { label: 'Valor Médio', value: `R$ ${parseFloat(totais.valor_medio_por_avaria || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, color: '#9b59b6' }
        ];

        cards.forEach((card, index) => {
            const x = startX + (index * (cardWidth + spacing));
            
            // Fundo do card
            this.doc
                .roundedRect(x, this.yPosition, cardWidth, cardHeight, 5)
                .fillColor(card.color + '20')
                .fill()
                .strokeColor(card.color)
                .lineWidth(1)
                .stroke();
            
            // Valor
            this.doc
                .fillColor('#2c3e50')
                .fontSize(12)
                .font('Helvetica-Bold')
                .text(card.value.toString(), x + 10, this.yPosition + 15, {
                    width: cardWidth - 20,
                    align: 'center'
                });
            
            // Label
            this.doc
                .fillColor('#666666')
                .fontSize(8)
                .font('Helvetica')
                .text(card.label, x + 10, this.yPosition + 35, {
                    width: cardWidth - 20,
                    align: 'center'
                });
        });

        this.yPosition += cardHeight + 30;
    }

    // Adicionar tabela de causas
    addCausasTable(analiseCausas, totais) {
        // Título da seção
        this.doc
            .fillColor('#2c3e50')
            .fontSize(14)
            .font('Helvetica-Bold')
            .text('Detalhamento por Causa', 50, this.yPosition);
        
        this.yPosition += 20;

        // Cabeçalho da tabela
        const headers = ['Causa', 'Avarias', '%', 'Peças', 'Valor Total', 'Impacto'];
        const columnWidths = [180, 60, 50, 60, 80, 60];
        let xPosition = 50;

        // Desenhar cabeçalho
        this.doc
            .fillColor('#ffffff')
            .rect(xPosition, this.yPosition, 450, 20)
            .fill('#2c3e50')
            .fill();
        
        headers.forEach((header, index) => {
            this.doc
                .fillColor('#ffffff')
                .fontSize(9)
                .font('Helvetica-Bold')
                .text(header, xPosition + 5, this.yPosition + 6, {
                    width: columnWidths[index] - 10,
                    align: 'left'
                });
            xPosition += columnWidths[index];
        });

        this.yPosition += 20;

        // Dados da tabela
        analiseCausas.forEach((causa, rowIndex) => {
            if (this.yPosition > 700) { // Nova página se necessário
                this.doc.addPage();
                this.yPosition = 50;
            }

            xPosition = 50;
            const bgColor = rowIndex % 2 === 0 ? '#f8f9fa' : '#ffffff';

            // Fundo da linha
            this.doc
                .fillColor(bgColor)
                .rect(xPosition, this.yPosition, 450, 15)
                .fill();

            // Causa
            this.doc
                .fillColor('#2c3e50')
                .fontSize(8)
                .font('Helvetica')
                .text(causa.causa, xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[0] - 10,
                    align: 'left'
                });
            xPosition += columnWidths[0];

            // Avarias
            this.doc
                .fillColor('#2c3e50')
                .fontSize(8)
                .text(causa.total_avarias.toString(), xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[1] - 10,
                    align: 'center'
                });
            xPosition += columnWidths[1];

            // Percentual
            this.doc
                .fillColor('#3498db')
                .fontSize(8)
                .text(`${parseFloat(causa.percentual_total || 0).toFixed(1)}%`, xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[2] - 10,
                    align: 'center'
                });
            xPosition += columnWidths[2];

            // Peças
            this.doc
                .fillColor('#2c3e50')
                .fontSize(8)
                .text(causa.total_pecas.toString(), xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[3] - 10,
                    align: 'center'
                });
            xPosition += columnWidths[3];

            // Valor Total
            this.doc
                .fillColor('#e74c3c')
                .fontSize(8)
                .text(`R$ ${parseFloat(causa.total_valor || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[4] - 10,
                    align: 'right'
                });
            xPosition += columnWidths[4];

            // Impacto
            const impacto = causa.total_valor > (totais.total_valor * 0.3) ? 'ALTO' : 
                           causa.total_valor > (totais.total_valor * 0.15) ? 'MÉDIO' : 'BAIXO';
            const impactoColor = impacto === 'ALTO' ? '#e74c3c' : impacto === 'MÉDIO' ? '#f39c12' : '#27ae60';
            
            this.doc
                .fillColor(impactoColor)
                .fontSize(8)
                .text(impacto, xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[5] - 10,
                    align: 'center'
                });

            this.yPosition += 15;
        });

        this.yPosition += 20;
    }

    // Adicionar tabela financeira
    addFinanceiroTable(perdasMensais) {
        // Título da seção
        this.doc
            .fillColor('#2c3e50')
            .fontSize(14)
            .font('Helvetica-Bold')
            .text('Evolução Mensal das Perdas', 50, this.yPosition);
        
        this.yPosition += 20;

        // Cabeçalho da tabela
        const headers = ['Mês', 'Avarias', 'Peças', 'Total Perdas (R$)', 'Média/Avaria (R$)'];
        const columnWidths = [100, 70, 70, 100, 100];
        let xPosition = 50;

        // Desenhar cabeçalho
        this.doc
            .fillColor('#ffffff')
            .rect(xPosition, this.yPosition, 440, 20)
            .fill('#2c3e50')
            .fill();
        
        headers.forEach((header, index) => {
            this.doc
                .fillColor('#ffffff')
                .fontSize(9)
                .font('Helvetica-Bold')
                .text(header, xPosition + 5, this.yPosition + 6, {
                    width: columnWidths[index] - 10,
                    align: 'center'
                });
            xPosition += columnWidths[index];
        });

        this.yPosition += 20;

        // Dados da tabela
        perdasMensais.forEach((mes, rowIndex) => {
            if (this.yPosition > 700) {
                this.doc.addPage();
                this.yPosition = 50;
            }

            xPosition = 50;
            const bgColor = rowIndex % 2 === 0 ? '#f8f9fa' : '#ffffff';
            const media = mes.total_avarias > 0 ? (mes.total_perdas / mes.total_avarias) : 0;

            // Fundo da linha
            this.doc
                .fillColor(bgColor)
                .rect(xPosition, this.yPosition, 440, 15)
                .fill();

            // Mês
            this.doc
                .fillColor('#2c3e50')
                .fontSize(8)
                .font('Helvetica-Bold')
                .text(mes.mes_formatado, xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[0] - 10,
                    align: 'left'
                });
            xPosition += columnWidths[0];

            // Avarias
            this.doc
                .fillColor('#2c3e50')
                .fontSize(8)
                .text(mes.total_avarias.toString(), xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[1] - 10,
                    align: 'center'
                });
            xPosition += columnWidths[1];

            // Peças
            this.doc
                .fillColor('#2c3e50')
                .fontSize(8)
                .text(mes.total_pecas.toString(), xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[2] - 10,
                    align: 'center'
                });
            xPosition += columnWidths[2];

            // Total Perdas
            this.doc
                .fillColor('#e74c3c')
                .fontSize(8)
                .text(`R$ ${parseFloat(mes.total_perdas || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[3] - 10,
                    align: 'right'
                });
            xPosition += columnWidths[3];

            // Média por Avaria
            this.doc
                .fillColor('#3498db')
                .fontSize(8)
                .text(`R$ ${parseFloat(media).toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, xPosition + 5, this.yPosition + 4, {
                    width: columnWidths[4] - 10,
                    align: 'right'
                });

            this.yPosition += 15;
        });

        this.yPosition += 20;
    }

    // Adicionar recomendações
    addRecomendacoes(analiseCausas, totais, tipo = 'causas') {
        if (this.yPosition > 650) {
            this.doc.addPage();
            this.yPosition = 50;
        }

        this.doc
            .fillColor('#2c3e50')
            .fontSize(14)
            .font('Helvetica-Bold')
            .text('Recomendações e Análise', 50, this.yPosition);
        
        this.yPosition += 20;

        if (tipo === 'causas' && analiseCausas.length > 0) {
            const causaPrincipal = analiseCausas[0];
            
            if (causaPrincipal.percentual_total > 30) {
                this.doc
                    .fillColor('#e74c3c')
                    .fontSize(10)
                    .font('Helvetica-Bold')
                    .text('🚨 ATENÇÃO: Ação Imediata Requerida', 50, this.yPosition);
                
                this.yPosition += 15;
                
                this.doc
                    .fillColor('#666666')
                    .fontSize(9)
                    .font('Helvetica')
                    .text(`A causa "${causaPrincipal.causa}" representa ${parseFloat(causaPrincipal.percentual_total).toFixed(1)}% do total de avarias e requer atenção imediata.`, 50, this.yPosition, {
                        width: 500,
                        align: 'left'
                    });
                
                this.yPosition += 30;
            }

            // Recomendações gerais
            const recomendacoes = [
                `Foco principal em: ${causaPrincipal.causa}`,
                'Implementar programa de treinamento específico',
                'Acompanhar indicadores semanalmente',
                'Revisar procedimentos das 3 principais causas'
            ];

            recomendacoes.forEach((rec, index) => {
                this.doc
                    .fillColor('#2c3e50')
                    .fontSize(9)
                    .text(`• ${rec}`, 60, this.yPosition);
                this.yPosition += 12;
            });
        } else if (tipo === 'financeiro') {
            const recomendacoes = [
                'Otimizar processos nas áreas com maiores perdas',
                'Implementar controles de qualidade mais rigorosos',
                'Treinamento específico para causas principais',
                'Revisar política de estocagem e manuseio',
                'Monitorar tendências mensalmente'
            ];

            recomendacoes.forEach((rec, index) => {
                this.doc
                    .fillColor('#2c3e50')
                    .fontSize(9)
                    .text(`• ${rec}`, 60, this.yPosition);
                this.yPosition += 12;
            });
        }

        this.yPosition += 20;
    }

    // Adicionar rodapé
    addFooter() {
        const footerY = 750;
        
        this.doc
            .strokeColor('#cccccc')
            .lineWidth(1)
            .moveTo(50, footerY)
            .lineTo(550, footerY)
            .stroke();
        
        this.doc
            .fillColor('#666666')
            .fontSize(8)
            .text('NextGen - Sistema de Gestão de Avarias', 50, footerY + 10);
        
        this.doc
            .fillColor('#666666')
            .fontSize(8)
            .text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 400, footerY + 10, {
                align: 'right'
            });
    }

    // Gerar PDF para análise de causas
    generateAnaliseCausasPDF(data, res) {
        const { analiseCausas, totais, periodo } = data;
        
        // Configurar response
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="analise-causas-${Date.now()}.pdf"`);

        // Pipe do PDF para a response
        this.doc.pipe(res);

        // Adicionar conteúdo
        this.addHeader('Análise Detalhada por Causa', periodo);
        this.addSummaryCards({...totais, causas_count: analiseCausas.length}, 'causas');
        this.addCausasTable(analiseCausas, totais);
        this.addRecomendacoes(analiseCausas, totais, 'causas');
        this.addFooter();

        // Finalizar
        this.doc.end();
    }

    // Gerar PDF para relatório financeiro
    generateRelatorioFinanceiroPDF(data, res) {
        const { resumo, perdasMensais, topProdutos, topCausas, projecao, periodo } = data;
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="relatorio-financeiro-${Date.now()}.pdf"`);

        this.doc.pipe(res);

        this.addHeader('Relatório Financeiro - Análise de Perdas', periodo);
        this.addSummaryCards(resumo, 'financeiro');
        
        // Adicionar seção de top produtos
        if (topProdutos.length > 0) {
            this.doc
                .fillColor('#2c3e50')
                .fontSize(14)
                .font('Helvetica-Bold')
                .text('Top 5 Produtos com Maiores Perdas', 50, this.yPosition);
            
            this.yPosition += 20;

            topProdutos.forEach((produto, index) => {
                this.doc
                    .fillColor('#2c3e50')
                    .fontSize(9)
                    .text(`${index + 1}. ${produto.produto}`, 60, this.yPosition);
                
                this.doc
                    .fillColor('#e74c3c')
                    .fontSize(9)
                    .text(`R$ ${parseFloat(produto.total_perdas).toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 400, this.yPosition, {
                        align: 'right'
                    });
                
                this.yPosition += 12;
            });

            this.yPosition += 20;
        }

        this.addFinanceiroTable(perdasMensais);
        this.addRecomendacoes(topCausas, resumo, 'financeiro');
        this.addFooter();

        this.doc.end();
    }
}

module.exports = PDFGenerator;