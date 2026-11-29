# KAN-475 — the 355 places typed both barber and hairdresser

Read from production D1 on 2026-11-29. Sorted by `hair_types_from_name`, the rule the Overture promoter now applies. Migration `cloudflare/migrations/0106_kan475_hair_name_decides.sql` writes the two "becomes" sections; the "stays both" section is untouched.

| Outcome | Places |
|---|---|
| Becomes hairdresser only | 250 |
| Becomes barber only | 42 |
| Stays both (name says both) | 63 |
| Name says neither | 0 |
| **Total** | **355** |

The rule: *barbearia / barbeiro / barber(shop)* means barber; *cabeleireiro(a) / hairdresser / hair salon / hair studio* means hairdresser. A cabeleireiro or hair studio that says *homem / homens / masculino / men's*, and no *senhoras / feminino / women / unissexo*, is a barbershop. A name with both words keeps both.


## Becomes hairdresser only (250)

| Name | Types before | Types after |
|---|---|---|
| 2Ways Hair Studio | hairdresser, barber | hairdresser |
| A T P Cabeleireiros | hairdresser, barber | hairdresser |
| Abel Cabeleireiros | hairdresser, barber | hairdresser |
| Acf Cabeleireiro | hairdresser, barber | hairdresser |
| Alberto Ferreira Cabeleireiros | hairdresser, barber | hairdresser |
| Alberto & Roger - Cabeleireiros | hairdresser, barber | hairdresser |
| Alcina Cabeleireiros | hairdresser, barber | hairdresser |
| Alice Cabeleireira | hairdresser, barber | hairdresser |
| Alice Cabeleireiro | hairdresser, barber | hairdresser |
| Ana Sofia Cabeleireiros / Almada | hairdresser, barber | hairdresser |
| Anabarros cabeleireiros | hairdresser, barber | hairdresser |
| António Guedes Cabeleireiro | hairdresser, barber | hairdresser |
| Artur Cabeleireiro | hairdresser, barber | hairdresser |
| Avila Cabeleireiro | hairdresser, barber | hairdresser |
| Axandre Cabeleireiros | hairdresser, barber | hairdresser |
| Beta cabeleireiro | hairdresser, barber | hairdresser |
| Bruno Almeida Cabeleireiros | hairdresser, barber | hairdresser |
| Butterfly Cabeleireiro | hairdresser, barber | hairdresser |
| Cabeleireira Dani | hairdresser, barber | hairdresser |
| Cabeleireira Esteticista de Maria da Conceicao Bras Lopes | hairdresser, barber | hairdresser |
| Cabeleireira Mila | hairdresser, barber | hairdresser |
| Cabeleireira Paula Dias | hairdresser, barber | hairdresser |
| Cabeleireira Rosy | hairdresser, barber | hairdresser |
| Cabeleireiro 4 Estacoes | hairdresser, barber | hairdresser |
| Cabeleireiro Adonis | hairdresser, barber | hairdresser |
| Cabeleireiro Albina Cardoso | hairdresser, barber | hairdresser |
| Cabeleireiro Alcino Lima | hairdresser, barber | hairdresser |
| Cabeleireiro Alice | hairdresser, barber | hairdresser |
| Cabeleireiro Alif | hairdresser, barber | hairdresser |
| Cabeleireiro Ana | hairdresser, barber | hairdresser |
| Cabeleireiro Ana | hairdresser, barber | hairdresser |
| Cabeleireiro Anocas | hairdresser, barber | hairdresser |
| Cabeleireiro Assunção | hairdresser, barber | hairdresser |
| Cabeleireiro Barbosa | hairdresser, barber | hairdresser |
| Cabeleireiro Bela Vista | hairdresser, barber | hairdresser |
| Cabeleireiro Bravos | hairdresser, barber | hairdresser |
| Cabeleireiro Caracol | hairdresser, barber | hairdresser |
| Cabeleireiro Carla Neves | hairdresser, barber | hairdresser |
| Cabeleireiro Carlos | hairdresser, barber | hairdresser |
| Cabeleireiro Charlot | hairdresser, barber | hairdresser |
| Cabeleireiro Cidália | hairdresser, barber | hairdresser |
| Cabeleireiro Clara | hairdresser, barber | hairdresser |
| Cabeleireiro Cláudia Barros | hairdresser, barber | hairdresser |
| Cabeleireiro Cláudia Tavares | hairdresser, barber | hairdresser |
| Cabeleireiro CM | hairdresser, barber | hairdresser |
| Cabeleireiro Corte Perfeito | hairdresser, barber | hairdresser |
| Cabeleireiro Cristina | hairdresser, barber | hairdresser |
| Cabeleireiro Cristina | hairdresser, barber | hairdresser |
| Cabeleireiro da Rita | hairdresser, barber | hairdresser |
| Cabeleireiro Dalva | hairdresser, barber | hairdresser |
| Cabeleireiro Deone | hairdresser, barber | hairdresser |
| Cabeleireiro Diory | hairdresser, barber | hairdresser |
| Cabeleireiro Dulce Caldeira | hairdresser, barber | hairdresser |
| Cabeleireiro e Estetica Nanda | hairdresser, barber | hairdresser |
| Cabeleireiro e Estética Rosa Soares | hairdresser, barber | hairdresser |
| Cabeleireiro Estética Lucita | hairdresser, barber | hairdresser |
| Cabeleireiro Estilo Proprio | hairdresser, barber | hairdresser |
| Cabeleireiro Fátima Figueiredo | hairdresser, barber | hairdresser |
| Cabeleireiro Fidalgos | hairdresser, barber | hairdresser |
| Cabeleireiro Francelina | hairdresser, barber | hairdresser |
| Cabeleireiro Gídia | hairdresser, barber | hairdresser |
| Cabeleireiro Horizonte | hairdresser, barber | hairdresser |
| Cabeleireiro Instituto de Beleza Espanhol | hairdresser, barber | hairdresser |
| Cabeleireiro Isabel Martinho | hairdresser, barber | hairdresser |
| Cabeleireiro Isidro | hairdresser, barber | hairdresser |
| Cabeleireiro Karisma | hairdresser, barber | hairdresser |
| Cabeleireiro Laçarote Branco | hairdresser, barber | hairdresser |
| Cabeleireiro Lady Teo | hairdresser, barber | hairdresser |
| Cabeleireiro Lena Conchinha | hairdresser, barber | hairdresser |
| Cabeleireiro Libela | hairdresser, barber | hairdresser |
| Cabeleireiro Light | hairdresser, barber | hairdresser |
| Cabeleireiro Lina | hairdresser, barber | hairdresser |
| Cabeleireiro Lisboa Europa | hairdresser, barber | hairdresser |
| Cabeleireiro Lurdes | hairdresser, barber | hairdresser |
| Cabeleireiro M Y N | hairdresser, barber | hairdresser |
| Cabeleireiro Margarida | hairdresser, barber | hairdresser |
| Cabeleireiro Margarida Campilho | hairdresser, barber | hairdresser |
| Cabeleireiro Maria Ângela Botelho | hairdresser, barber | hairdresser |
| Cabeleireiro Maria Raquel | hairdresser, barber | hairdresser |
| Cabeleireiro Marijú | hairdresser, barber | hairdresser |
| Cabeleireiro Melro | hairdresser, barber | hairdresser |
| Cabeleireiro Micaela | hairdresser, barber | hairdresser |
| Cabeleireiro Mickael | hairdresser, barber | hairdresser |
| Cabeleireiro Miguel | hairdresser, barber | hairdresser |
| Cabeleireiro Miguel Garcia | hairdresser, barber | hairdresser |
| Cabeleireiro Minda | hairdresser, barber | hairdresser |
| Cabeleireiro Nandita | hairdresser, barber | hairdresser |
| Cabeleireiro Ni | hairdresser, barber | hairdresser |
| Cabeleireiro Nicolau | hairdresser, barber | hairdresser |
| Cabeleireiro Panita | hairdresser, barber | hairdresser |
| Cabeleireiro Paula | hairdresser, barber | hairdresser |
| Cabeleireiro Pedro Melo | hairdresser, barber | hairdresser |
| Cabeleireiro Plix | hairdresser, barber | hairdresser |
| Cabeleireiro Pop Vague | hairdresser, barber | hairdresser |
| Cabeleireiro Pura Beleza | hairdresser, barber | hairdresser |
| Cabeleireiro Rodrigues | hairdresser, barber | hairdresser |
| Cabeleireiro Rosinda | hairdresser, barber | hairdresser |
| Cabeleireiro Ryade | hairdresser, barber | hairdresser |
| Cabeleireiro Salão Verde | hairdresser, barber | hairdresser |
| Cabeleireiro San Vincent | hairdresser, barber | hairdresser |
| Cabeleireiro Sanremo | hairdresser, barber | hairdresser |
| Cabeleireiro São Joao da Praca | hairdresser, barber | hairdresser |
| Cabeleireiro Sofia | hairdresser, barber | hairdresser |
| Cabeleireiro stephane | hairdresser, barber | hairdresser |
| Cabeleireiro Suiça | hairdresser, barber | hairdresser |
| Cabeleireiro Susana & Paulo | hairdresser, barber | hairdresser |
| Cabeleireiro Suzibel | hairdresser, barber | hairdresser |
| Cabeleireiro Teresa Almeida | hairdresser, barber | hairdresser |
| Cabeleireiro Toque Ideal | hairdresser, barber | hairdresser |
| Cabeleireiro Valdete Salgado | hairdresser, barber | hairdresser |
| Cabeleireiro Veronique | hairdresser, barber | hairdresser |
| Cabeleireiro Versalhes | hairdresser, barber | hairdresser |
| Cabeleireiro Vitorino | hairdresser, barber | hairdresser |
| Cabeleireiro Vitorino | hairdresser, barber | hairdresser |
| Cabeleireiro Women | hairdresser, barber | hairdresser |
| Cabeleireiro Zirita e Debora | hairdresser, barber | hairdresser |
| Cabeleireiros Catarina | hairdresser, barber | hairdresser |
| Cabeleireiros Célia & Paula | hairdresser, barber | hairdresser |
| Cabeleireiros Elyse | hairdresser, barber | hairdresser |
| Cabeleireiros Fidalgo | hairdresser, barber | hairdresser |
| Cabeleireiros Helenos | hairdresser, barber | hairdresser |
| Cabeleireiros Laura | hairdresser, barber | hairdresser |
| Cabeleireiros Monteiro's | hairdresser, barber | hairdresser |
| Cabeleireiros Pragal | hairdresser, barber | hairdresser |
| Cabeleireiros Sandra Pacheco | hairdresser, barber | hairdresser |
| Cabeleireiros Sofisara | hairdresser, barber | hairdresser |
| Carla Cabeleireiros | hairdresser, barber | hairdresser |
| Carla Coelho Cabeleireiros | hairdresser, barber | hairdresser |
| Carolina Cabeleireira | hairdresser, barber | hairdresser |
| Carvalho Cabeleireiro | hairdresser, barber | hairdresser |
| Castanheira Cabeleireiros | hairdresser, barber | hairdresser |
| Cátia Moço Cabeleireiro | hairdresser, barber | hairdresser |
| Célia Cabeleireiros Unipessoal | hairdresser, barber | hairdresser |
| Centro de Estetica Cabeleireiro Baeta | hairdresser, barber | hairdresser |
| Charme Afonsoeiro Cabeleireiro | hairdresser, barber | hairdresser |
| Charme Cabeleireiro | hairdresser, barber | hairdresser |
| Cheetah Hair Studio | hairdresser, barber | hairdresser |
| Cortibel Cabeleireiro | hairdresser, barber | hairdresser |
| Cristal Azul Cabeleireiros | hairdresser, barber | hairdresser |
| Daniel Cabeleireiros | hairdresser, barber | hairdresser |
| Daniel & Olinda Cabeleireiros | hairdresser, barber | hairdresser |
| Década hair studio | hairdresser, barber | hairdresser |
| Domingos Macedo Cabeleireiros | hairdresser, barber | hairdresser |
| Domus Hair Studio | hairdresser, barber | hairdresser |
| Duques Hairstudio | hairdresser, barber | hairdresser |
| Elephant Hair Studio | hairdresser, barber | hairdresser |
| Elimena Cabeleireiros | hairdresser, barber | hairdresser |
| Elisabete Cabeleireiros Unipessoal | hairdresser, barber | hairdresser |
| Emilia Gomes Cabeleireiros e Estetica | hairdresser, barber | hairdresser |
| Fernanda Cabeleireiros | hairdresser, barber | hairdresser |
| Fernanda Cabeleireiros | hairdresser, barber | hairdresser |
| Ferreira Cabeleireiros | hairdresser, barber | hairdresser |
| Franciele Cabeleireiro | hairdresser, barber | hairdresser |
| Graça Barreira Cabeleireiros | hairdresser, barber | hairdresser |
| Graça Cabeleireira | hairdresser, barber | hairdresser |
| Grace cabeleireiro | hairdresser, barber | hairdresser |
| Graciete Cabeleireiros | hairdresser, barber | hairdresser |
| Granja Cabeleireiros | hairdresser, barber | hairdresser |
| Guillotine Hair Studio | hairdresser, barber | hairdresser |
| Helena Sousa Cabeleireiros e Estetica | hairdresser, barber | hairdresser |
| Hermany Cabeleireiros | hairdresser, barber | hairdresser |
| Hesadu-Cabeleireiros | hairdresser, barber | hairdresser |
| HR Cabeleireiro | hairdresser, barber | hairdresser |
| Idalina Cabeleireira | hairdresser, barber | hairdresser |
| IF Cabeleireiros | hairdresser, barber | hairdresser |
| Iluminados Hair Studio | hairdresser, barber | hairdresser |
| Imagens de marca cabeleireiros | hairdresser, barber | hairdresser |
| In-Foco Cabeleireiro | hairdresser, barber | hairdresser |
| Incógnito Cabeleireiros | hairdresser, barber | hairdresser |
| Ines Pereira - Cabeleireiros | hairdresser, barber | hairdresser |
| Inez Santos Cabeleireiros | hairdresser, barber | hairdresser |
| Irene & Cristina - Cabeleireiros | hairdresser, barber | hairdresser |
| Isabel Penteados Cabeleireiros | hairdresser, barber | hairdresser |
| Isabel Reis Cabeleireiros | hairdresser, barber | hairdresser |
| Ivone Silva Cabeleireiros | hairdresser, barber | hairdresser |
| Jessy&guga Cabeleireiros | hairdresser, barber | hairdresser |
| Joao Cabeleireiro | hairdresser, barber | hairdresser |
| JoelHair - Cabeleireiro | hairdresser, barber | hairdresser |
| Jorge Machado Cabeleireiro | hairdresser, barber | hairdresser |
| José Carlos Cabeleireiro | hairdresser, barber | hairdresser |
| Júlia Gomes da Cunha - Cabeleireiros | hairdresser, barber | hairdresser |
| Karla Cabeleireiro | hairdresser, barber | hairdresser |
| Kutz Hair Studio | hairdresser, barber | hairdresser |
| Linda Cabeleireiros | hairdresser, barber | hairdresser |
| Lito's Cabeleireiros | hairdresser, barber | hairdresser |
| Lúcia Cabeleireiros | hairdresser, barber | hairdresser |
| Manel Cabeleireiro | hairdresser, barber | hairdresser |
| Margarida Pereira Cabeleireiro | hairdresser, barber | hairdresser |
| Maria José Cabeleireiros | hairdresser, barber | hairdresser |
| Maria Jose Mourao Monteiro Cabeleireiros | hairdresser, barber | hairdresser |
| Marita Cunha Cabeleireira | hairdresser, barber | hairdresser |
| Marques Cabeleireiros | hairdresser, barber | hairdresser |
| Mena Cabeleireiros | hairdresser, barber | hairdresser |
| Miguel Oliveira Cabeleireiros | hairdresser, barber | hairdresser |
| Mila Cabeleireiro | hairdresser, barber | hairdresser |
| Nanda Cabeleireiros | hairdresser, barber | hairdresser |
| Nani Cabeleireiros | hairdresser, barber | hairdresser |
| Np Cabeleireiros | hairdresser, barber | hairdresser |
| Patricia Pierre Cabeleireiros | hairdresser, barber | hairdresser |
| Patrick Cabeleireiro | hairdresser, barber | hairdresser |
| Paula Bras Cabeleireiro | hairdresser, barber | hairdresser |
| Paula Correia Cabeleireiros | hairdresser, barber | hairdresser |
| Paula Teixeira Cabeleireiros | hairdresser, barber | hairdresser |
| Pedro Cabeleireiro | hairdresser, barber | hairdresser |
| Pedro Cabeleireiro | hairdresser, barber | hairdresser |
| Pedro Pinto - Cabeleireiro | hairdresser, barber | hairdresser |
| Pena Hair Studio | hairdresser, barber | hairdresser |
| Pente & Corte Cabeleireiro | hairdresser, barber | hairdresser |
| Pentearte cabeleireiros | hairdresser, barber | hairdresser |
| Presentelegante Cabeleireiros by Celeste Matos | hairdresser, barber | hairdresser |
| QB Cabeleireiros | hairdresser, barber | hairdresser |
| Raquel Cabeleireiro (Dorita) | hairdresser, barber | hairdresser |
| Regiane Cabeleireiros | hairdresser, barber | hairdresser |
| Restelo Sol Cabeleireiro | hairdresser, barber | hairdresser |
| Rogério’s Cabeleireiro | hairdresser, barber | hairdresser |
| Rui Machado Hair Studio | hairdresser, barber | hairdresser |
| Salão Cabeleireiro e Estética Helena Dias | hairdresser, barber | hairdresser |
| Salão Cabeleireiro Salúquia | hairdresser, barber | hairdresser |
| Salao Fania Cabeleireiros | hairdresser, barber | hairdresser |
| Salao perfil cabeleireiros | hairdresser, barber | hairdresser |
| Salão Teixeira Cabeleireiro | hairdresser, barber | hairdresser |
| Samanta Cabeleireiros | hairdresser, barber | hairdresser |
| Sandra Cabeleireiro | hairdresser, barber | hairdresser |
| Sandra e Cristina Cabeleireiras | hairdresser, barber | hairdresser |
| Sanjam Cabeleireiros | hairdresser, barber | hairdresser |
| Sara Cabeleireiros | hairdresser, barber | hairdresser |
| Sargaceira Cabeleireiros | hairdresser, barber | hairdresser |
| Satybeauty Cabeleireiro | hairdresser, barber | hairdresser |
| Selene Cabeleireiros | hairdresser, barber | hairdresser |
| Sergio Filipe Cabeleireiros | hairdresser, barber | hairdresser |
| Sérgio Mendes hair studio | hairdresser, barber | hairdresser |
| Simão Cabeleireiro | hairdresser, barber | hairdresser |
| Siria Cabeleireira | hairdresser, barber | hairdresser |
| Sonia Magalhães Cabeleireiro | hairdresser, barber | hairdresser |
| SR Cabeleireiros | hairdresser, barber | hairdresser |
| Studio 08 cabeleireiro unissexo | hairdresser, barber | hairdresser |
| Sutil Cabeleireiros | hairdresser, barber | hairdresser |
| Taveira Cabeleireiros | hairdresser, barber | hairdresser |
| Teresa Afonso Cabeleireiro | hairdresser, barber | hairdresser |
| Teresa Vieira Cabeleireiros | hairdresser, barber | hairdresser |
| Thomluc -  Formação Profissional Cabeleireiro e Estética | hairdresser, barber | hairdresser |
| Three brothers cabeleireiro | hairdresser, barber | hairdresser |
| Tiago Prata Cabeleireiros | hairdresser, barber | hairdresser |
| Topázio Cabeleireiros | hairdresser, barber | hairdresser |
| Vieira Cabeleireiros | hairdresser, barber | hairdresser |
| Visual Cabeleireiro | hairdresser, barber | hairdresser |
| Vítor Cabeleireiro | hairdresser, barber | hairdresser |
| Vortex Hair Studio | hairdresser, barber | hairdresser |
| Zenique Cabeleireiro | hairdresser, barber | hairdresser |
| Zira Cabeleireiro | hairdresser, barber | hairdresser |

## Becomes barber only (42)

| Name | Types before | Types after |
|---|---|---|
| 19 Men's Hair Studio | hairdresser, barber | barber |
| Alves Barbearia | barber, hairdresser | barber |
| Armindo Barbearia | barber, hairdresser | barber |
| art LY studio • Salão de Beleza • Barbearia / Vila Nova da Telha | barber, hairdresser | barber |
| Barbearia Álvaro | barber, hairdresser | barber |
| Barbearia Cascais | barber, hairdresser | barber |
| Barbearia Castelo | barber, hairdresser | barber |
| Barbearia da Olinda | barber, hairdresser | barber |
| Barbearia do Mercado | barber, hairdresser | barber |
| Barbearia do Nepal | barber, hairdresser | barber |
| Barbearia do Prata | barber, hairdresser | barber |
| Barbearia do Sameiro | barber, hairdresser | barber |
| Barbearia Funcheira | barber, hairdresser | barber |
| Barbearia Malveiro | barber, hairdresser | barber |
| Barbearia Mineiros | barber, hairdresser | barber |
| Barbearia Moustache | barber, hairdresser | barber |
| Barbearia Ortiz Haircuts | barber, hairdresser | barber |
| Barbearia Perdigao | barber, hairdresser | barber |
| Barbearia Ritz | barber, hairdresser | barber |
| Barbearia S. José | barber, hairdresser | barber |
| Barbearia Silva | barber, hairdresser | barber |
| Barbearia Xiga | barber, hairdresser | barber |
| Cabeleireiro Caboz para Homens | hairdresser, barber | barber |
| Cabeleireiro de Homem CasaBlanca | hairdresser, barber | barber |
| Cabeleireiro de Homens | hairdresser, barber | barber |
| Chocolate Mini Spa - Barbearia - Barbershop | barber, hairdresser | barber |
| Corte Design-Cabeleireiro de homens | hairdresser, barber | barber |
| Espaço C - Cabeleireiros de Homens | hairdresser, barber | barber |
| Hugo Gilvaz Cabeleireiro De Homens | hairdresser, barber | barber |
| Jorge Nogueira - Cabeleireiro de Homens | hairdresser, barber | barber |
| Just men - Cabeleireiro de Homens | hairdresser, barber | barber |
| Kefi barbearia | barber, hairdresser | barber |
| KIM Cabeleireiro de Homens - Hairstylist | hairdresser, barber | barber |
| Marco silva cabeleireiro de homens areias s vicente | hairdresser, barber | barber |
| O Fernando Barbearia | barber, hairdresser | barber |
| Old School Barbearia | barber, hairdresser | barber |
| ORLY Cabeleireiro Masculino | hairdresser, barber | barber |
| Patrícia Cabeleireiro Homem | hairdresser, barber | barber |
| Paulo Rocha Cabeleireiro Masculino | hairdresser, barber | barber |
| TOP Cabeleireiro Masculino | hairdresser, barber | barber |
| V.Barbearia | barber, hairdresser | barber |
| Zeze Barbearia | barber, hairdresser | barber |

## Stays both (63)

| Name | Types before | Types after |
|---|---|---|
| Adri Cruz - Cabeleireira/Barbeiro | barber, hairdresser | barber, hairdresser |
| Amadeu's Cabeleireiro e Barbearia | hairdresser, barber | hairdresser, barber |
| Amigos Cabeleireiros Barber Shop Montijo | hairdresser, barber | hairdresser, barber |
| Andy Rey Barbeiro Cabeleireiro | barber, hairdresser, salon | barber, hairdresser, salon |
| Barbearia/Cabeleireiro | barber, hairdresser, salon | barber, hairdresser, salon |
| Barbearia & Cabeleireiro unissexo do FINO | hairdresser, barber | hairdresser, barber |
| Barbearia e Cabeleireira Bessas | hairdresser, barber | hairdresser, barber |
| BARbearia e Cabeleireiro by Henrique Ribeiro | barber, hairdresser, salon | barber, hairdresser, salon |
| Barbearia e Cabeleireiro Garibaldi | barber, hairdresser, salon | barber, hairdresser, salon |
| Barbearia Ibel Cabeleireiros | barber, hairdresser | barber, hairdresser |
| Barbeleiro - Barbeiro & Cabeleireiro | barber, hairdresser, spa | barber, hairdresser, spa |
| Cabeleireira E Barbearia | barber, hairdresser | barber, hairdresser |
| Cabeleireiro/Barbeiro da Zoya | barber, hairdresser, salon | barber, hairdresser, salon |
| Cabeleireiro barbeiro renascer de novo | barber, hairdresser, salon | barber, hairdresser, salon |
| cabeleireiro de homens(barbearia) | hairdresser, barber | hairdresser, barber |
| Cabeleireiro de Homens&Barbearia "Quintino" | barber, hairdresser, salon | barber, hairdresser, salon |
| Cabeleireiro e Barbearia | hairdresser, barber | hairdresser, barber |
| Cabeleireiros & Barbearia - Patrícia Rodrigues | hairdresser, barber | hairdresser, barber |
| Cabeleireiros Barber Shop Estética | hairdresser, barber | hairdresser, barber |
| Cana Caiana Cabeleireiro Barbeiro | barber, hairdresser, spa | barber, hairdresser, spa |
| Carlos Mota Cabeleireiro e Barbeiro de Homem | hairdresser, barber | hairdresser, barber |
| Carluz Cuba Hair Studio Barbearia | hairdresser, barber | hairdresser, barber |
| Cecília Antunes - Cabeleireiro, Estética e Barbearia | barber, hairdresser | barber, hairdresser |
| D&N Cabeleireiro Barbearia Estética | barber, hairdresser, spa | barber, hairdresser, spa |
| Daniela Dias Cabeleireiro, Estética e Barbearia | barber, hairdresser | barber, hairdresser |
| Double F Barbearia & Cabeleireiro | hairdresser, barber | hairdresser, barber |
| Fátima Cabeleireiro e Barbearia | barber, hairdresser | barber, hairdresser |
| Filipa Silva Cabeleireiro e Barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| Fusion / Barbearia, salão de cabeleireira e estética | hairdresser, barber | hairdresser, barber |
| Fusionglamour Cabeleireiro & Barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| GCR Cabeleireiro & Barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| Gi Viana Cabeleireiros e Barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| Glam Studio- cabeleireiro/barbearia/ estética | hairdresser, barber | hairdresser, barber |
| Gusbarber Cabeleireiro de Homens Barbearia | hairdresser, barber | hairdresser, barber |
| Hugo Pontes Cabeleireiro/Barbeiro | barber, hairdresser, salon | barber, hairdresser, salon |
| Kontrast – Cabeleireiro, Barbeiro & Estética | barber, hairdresser, spa | barber, hairdresser, spa |
| LS Cabeleireiros & barbearia | hairdresser, barber | hairdresser, barber |
| Márcio de Oliveira Cabeleireiro/barbeiro | hairdresser, barber | hairdresser, barber |
| Maria Rodrigues Cabeleireiros Estetica and Barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| MB Cabeleireiro / BarberShop | hairdresser, barber | hairdresser, barber |
| MC Cabeleireiro & Barbeiro | barber, hairdresser | barber, hairdresser |
| MLSG Barbearia Cabeleireiro de Homens | barber, hairdresser, spa | barber, hairdresser, spa |
| MZ Barbearia, Cabeleireiro e Estética | barber, hairdresser, salon | barber, hairdresser, salon |
| N&H- Cabeleireiro, Barbeiro e Estética | barber, hairdresser, salon | barber, hairdresser, salon |
| Nexus Barbearia e Cabeleireiro | hairdresser, barber | hairdresser, barber |
| Novo Visual Cabeleireiros e Barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| Nuno Cabeleireiro e Barbearia | hairdresser, barber | hairdresser, barber |
| Oficina do Barbeiro - Barbearia, Cabeleireira, Piercing & Tattoo | tattoo, hairdresser, barber | tattoo, hairdresser, barber |
| Patriciana cabeleireiro barbearia e estética | barber, hairdresser, salon | barber, hairdresser, salon |
| Regina Nazareth Salão de cabeleireiro / Barbearia | barber, hairdresser, salon | barber, hairdresser, salon |
| Royal Cabeleireiro Barbearia e Estética | barber, hairdresser, salon | barber, hairdresser, salon |
| Rute Almeida - Cabeleireiro e Estetica de Senhoras & Barbearia | barber, hairdresser, salon | barber, hairdresser, salon |
| Salão Filipe cabeleireiros barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| Sandra Alves - Cabeleireiro, Barbearia & Estética unissexo | hairdresser, barber | hairdresser, barber |
| Sandrinho cabeleireiro barbeiro | barber, hairdresser | barber, hairdresser |
| Sãozita Cabeleireiro & Barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| SF Cabeleireiro E Barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| Sofia Teles Cabeleireiro&Barbearia | barber, hairdresser, spa | barber, hairdresser, spa |
| SP Cabeleireiro, Barbearia & Estética | barber, hairdresser, salon | barber, hairdresser, salon |
| Studio Minucelli Cabeleireiro e barbearia | barber, hairdresser | barber, hairdresser |
| Tiago Lopes barbershop\ cabeleireiro | hairdresser, barber | hairdresser, barber |
| Tó Pereira Cabeleireiro & Barbearia | hairdresser, barber | hairdresser, barber |
| Vip2 Estetica Cabeleireiro Barber Shop | hairdresser, barber | hairdresser, barber |
