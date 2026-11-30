import express, { Request, Response } from "express";
import { AppDataSource } from "../data-source";
import { ProductCategory } from "../entity/ProductCategories";
import { PaginationServices } from "../services/PaginationServices";
import * as yup from "yup";
import { Not } from "typeorm";
import { verifyToken } from "../middlewares/authMiddleware";

const router = express.Router();

//Rota GET para listar todas as categorias de produtos com paginação
router.get("/product-categories", verifyToken, async (req: Request, res: Response) => {
    try {

        // Buscar todas as categorias de produtos no banco de dados
        const productCategoryRepository = AppDataSource.getRepository(ProductCategory);

        //receber o numero da pagina e definir pagina 1 como padrão
        const page = Number(req.query.page) || 1;

        // Definir o limite de registros por página
        const limite = Number(req.query.limit) || 10;

        // Chamar o serviço de paginação para obter os dados paginados
        const result = await PaginationServices.paginate(productCategoryRepository, page, limite, { id: "DESC" });

        //retornar a resposta com os ados e informações de paginação
        res.status(200).json(result);
        return;

    } catch (error) {
        res.status(500).json({
            message: "Erro ao buscar categorias de produtos!",
        });
        return;
    }
});

//Rota GET para visualizar uma categoria de produto específica
router.get("/product-categories/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const productCategoryRepository = AppDataSource.getRepository(ProductCategory);
        const productCategory = await productCategoryRepository.findOneBy({ id: parseInt(id as string) });

        if (!productCategory) {
            res.status(404).json({
                message: "Categoria de produto não encontrada!",
            });
            return;
        }

        res.status(200).json(productCategory);
        return;

    } catch (error) {
        res.status(500).json({
            message: "Erro ao buscar categoria de produto!",
        });
        return;
    }
});

//Rota POST para criar uma nova categoria de produto
router.post("/product-categories", verifyToken, async (req: Request, res: Response) => {
    try {
        const data = req.body;

        const schema = yup.object().shape({
            name: yup.string()
                .trim()
                .required("O nome da categoria é obrigatório!")
                .min(3, "O nome da categoria deve ter no mínimo 3 caracteres!")
        });

        // O validate retorna os dados já tratados (com trim aplicado)
        const validatedData = await schema.validate(data, { abortEarly: false });

        const productCategoryRepository = AppDataSource.getRepository(ProductCategory);

        // Verificar se já existe uma categoria de produto com o mesmo nome
        const existingProductCategory = await productCategoryRepository.findOne({
            where: { name: validatedData.name },
        });

        if (existingProductCategory) {
            res.status(400).json({
                message: "Já existe uma categoria de produto cadastrada com esse nome!",
            });
            return;
        }

        const newProductCategory = productCategoryRepository.create(validatedData);

        await productCategoryRepository.save(newProductCategory);

        res.status(201).json({
            message: "Categoria de produto criada com sucesso!",
            ProductCategory: newProductCategory,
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
            message: "Erro ao criar categoria de produto!",
        });
        return;
    }
});


//Rota PUT para atualizar uma categoria de produto existente
router.put("/product-categories/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        // Extrair o ID da categoria de produto dos parâmetros da rota
        const { id } = req.params;
        const productCategoryId = parseInt(id as string);

        // Extrair os dados atualizados da categoria de produto do corpo da requisição
        const data = req.body;

        const schema = yup.object().shape({
            name: yup.string()
                .trim()
                .required("O nome da categoria é obrigatório!")
                .min(3, "O nome da categoria deve ter no mínimo 3 caracteres!")
        });

        // O validate retorna os dados já tratados (com trim aplicado)
        const validatedData = await schema.validate(data, { abortEarly: false });

        // Obter o repositório da entidade ProductCategory
        const productCategoryRepository = AppDataSource.getRepository(ProductCategory);

        // Buscar a categoria de produto existente pelo ID
        const productCategory = await productCategoryRepository.findOneBy({ id: productCategoryId });

        // Verificar se a categoria de produto foi encontrada
        if (!productCategory) {
            res.status(404).json({
                message: "Categoria de produto não encontrada!",
            });
            return;
        }

        // Verificar se outra categoria de produto já usa esse nome
        const existingProductCategory = await productCategoryRepository.findOne({
            where: {
                name: validatedData.name,
                id: Not(productCategoryId), // Excluir a categoria atual da verificação de duplicidade
            },
        });

        if (existingProductCategory) {
            res.status(400).json({
                message: "Já existe uma categoria de produto cadastrada com esse nome!",
            });
            return;
        }

        // Atualizar os dados da categoria de produto com os novos valores
        productCategoryRepository.merge(productCategory, validatedData);

        // Salvar as alterações no banco de dados
        const updatedProductCategory = await productCategoryRepository.save(productCategory);

        // Retornar a resposta com a categoria de produto atualizada
        res.status(200).json({
            message: "Categoria de produto atualizada com sucesso!",
            ProductCategory: updatedProductCategory,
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
            message: "Erro ao atualizar categoria de produto!",
        });
        return;
    }
});

//Rota DELETE para excluir uma categoria de produto existente
router.delete("/product-categories/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const productCategoryRepository = AppDataSource.getRepository(ProductCategory);
        const productCategory = await productCategoryRepository.findOneBy({ id: parseInt(id as string) });

        if (!productCategory) {
            res.status(404).json({
                message: "Categoria de produto não encontrada!",
            });
            return;
        }

        await productCategoryRepository.remove(productCategory);

        res.status(200).json({
            message: "Categoria de produto excluída com sucesso!",
        });
        return;


    } catch (error) {
        res.status(500).json({
            message: "Erro ao excluir categoria de produto!",
        });
        return;
    }
});


export default router;
