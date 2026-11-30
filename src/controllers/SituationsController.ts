import express, { Request, Response } from "express";
import { AppDataSource } from "../data-source";
import { Situation } from "../entity/Situations";
import { PaginationServices } from "../services/PaginationServices";
import * as yup from "yup";
import { Not } from "typeorm";
import { verifyToken } from "../middlewares/authMiddleware";

const router = express.Router();

//Criar Lista
router.get("/situations", verifyToken, async (req: Request, res: Response) => {
    try {
        // Buscar todas as situações no banco de dados
        const situationRepository = AppDataSource.getRepository(Situation);

        //receber o numero da pagina e definir pagina 1 como padrão
        const page = Number(req.query.page) || 1;

        // Definir o limite de registros por página
        const limite = Number(req.query.limit) || 10;


        // Chamar o serviço de paginação para obter os dados paginados
        const result = await PaginationServices.paginate(situationRepository, page, limite, { id: "DESC" });


        //retornar a resposta com os ados e informações de paginação
        res.status(200).json(result);
        return;

    } catch (error) {
        res.status(500).json({
            message: "Erro ao buscar situações!",
        });
        return;
    }
});

//Rota GET para visualizar uma situação específica
router.get("/situations/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const situationRepository = AppDataSource.getRepository(Situation);
        const situation = await situationRepository.findOneBy({ id: parseInt(id as string) });

        if (!situation) {
            res.status(404).json({
                message: "Situação não encontrada!",
            });
            return;
        }

        res.status(200).json(situation);
        return;


    } catch (error) {
        res.status(500).json({
            message: "Erro ao buscar situação!",
        });
        return;
    }
});

//Rota POST
router.post("/situations", verifyToken, async (req: Request, res: Response) => {
    try {
        const data = req.body;

        const schema = yup.object().shape({
            nameSituation: yup.string()
                .trim()
                .required("O nome da situação é obrigatório!")
                .min(3, "O nome da situação deve ter no mínimo 3 caracteres!")
        });

        // O validate retorna os dados já tratados (com trim aplicado)
        const validatedData = await schema.validate(data, { abortEarly: false });

        const situationRepository = AppDataSource.getRepository(Situation);

        const existingSituation = await situationRepository.findOne({
            where: { nameSituation: validatedData.nameSituation },
        });

        if (existingSituation) {
            res.status(400).json({
                message: "Já existe uma situação cadastrada com esse nome!",
            });
            return;
        }

        const newSituation = situationRepository.create(validatedData);

        await situationRepository.save(newSituation);

        res.status(201).json({
            message: "Situação criada com sucesso!",
            Situation: newSituation,
        });
        return;

    } catch (error) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        res.status(500).json({
            message: "Erro ao criar situação!",
        });
        return;
    }
});


//Rota PUT Atualizar uma situação específica
router.put("/situations/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        var data = req.body;

        const schema = yup.object().shape({
            nameSituation: yup.string()
                .required("O nome da situação é obrigatório!")
                .min(3, "O nome da situação deve ter no mínimo 3 caracteres!")

        });

        await schema.validate(data, { abortEarly: false });

        const situationRepository = AppDataSource.getRepository(Situation);

        const situationId = parseInt(id as string);

        const situation = await situationRepository.findOneBy({ id: situationId });

        if (!situation) {
            res.status(404).json({
                message: "Situação não encontrada!",
            });
            return;
        }

        const existingSituation = await situationRepository.findOne({
            where: {
                nameSituation: data.nameSituation,
                id: Not(situationId), // Excluir a situação atual da verificação de duplicidade
            }
        });

        if (existingSituation) {
            res.status(400).json({
                message: "Situação já existe uma situação cadastrada com esse nome!",
            });
            return;
        }



        //Atualizar os dados da situação com os novos valores
        situationRepository.merge(situation, data);

        // Salvar as alterações no banco de dados
        const updatedSituation = await situationRepository.save(situation);

        res.status(200).json({
            message: "Situação atualizada com sucesso!",
            Situation: updatedSituation,
        });
        return;

    } catch (error) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        res.status(500).json({
            message: "Erro ao atualizar situação!",
        });

    }
});


//Rota DELETE uma situação específica
router.delete("/situations/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const situationRepository = AppDataSource.getRepository(Situation);
        const situationId = parseInt(id as string);
        const situation = await situationRepository.findOneBy({ id: situationId });

        if (!situation) {
            res.status(404).json({
                message: "Situação não encontrada!",
            });
            return;
        }

        // Excluir a situação
        await situationRepository.remove(situation);

        res.status(200).json({
            message: "Situação excluída com sucesso!",
        });
        return;


    } catch (error) {
        res.status(500).json({
            message: "Erro ao excluir situação!",
        });
        return;
    }
});


export default router;