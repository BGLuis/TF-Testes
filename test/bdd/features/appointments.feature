# language: pt
Funcionalidade: Agendamento e disponibilidade de serviços no AgendaFácil
  Como um cliente do AgendaFácil
  Quero consultar serviços, realizar agendamentos, verificar disponibilidade e cancelar agendamentos
  Para garantir que as regras de negócio sejam respeitadas

  Cenário: Realizar agendamento com sucesso em horário disponível
    Dado que existe um serviço cadastrado no sistema
    E que o horário das 10:00 de uma data futura está disponível
    Quando o cliente solicita um agendamento para esse serviço às 10:00
    Então o sistema deve confirmar o agendamento com status "CONFIRMED"

  Cenário: Impedir agendamento em horário conflitante considerando a duração do serviço
    Dado que existe um serviço de 60 minutos cadastrado no sistema
    E que já existe um agendamento ativo às 14:00 para essa data futura
    Quando outro cliente solicita um agendamento às 14:30 na mesma data
    Então o sistema deve rejeitar a solicitação com conflito
    E deve informar que o horário não está disponível

  Cenário: Impedir agendamento em data passada
    Dado que existe um serviço cadastrado no sistema
    Quando o cliente solicita um agendamento para uma data passada
    Então o sistema deve rejeitar a solicitação por data inválida

  Cenário: Cancelar agendamento ativo e liberar o horário correspondente
    Dado que existe um serviço cadastrado no sistema
    E que existe um agendamento ativo às 16:00 de uma data futura
    Quando o cliente solicita o cancelamento desse agendamento
    Então o sistema deve atualizar o status do agendamento para "CANCELLED"
    E o horário das 16:00 deve voltar a ficar disponível para um novo agendamento
