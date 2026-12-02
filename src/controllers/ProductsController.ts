import express, { Request, Response } from "express";
import slugify from "slugify";
import { AppDataSource } from "../data-source";
import { Product } from "../entity/Products";
import { PaginationServices } from "../services/PaginationServices";
import * as yup from "yup";
import { Not } from "typeorm";
import { verifyToken } from "../middlewares/authMiddleware";

const router = express.Router();

// Rota GET para listar todos os produtos com paginação
router.get("/products", verifyToken, async (req: Request, res: Response) => {
    try {
        const productRepository = AppDataSource.getRepository(Product);

        // Receber o número da página e definir página 1 como padrão
        const page = Number(req.query.page) || 1;

        // Definir o limite de registros por página
        const limite = Number(req.query.limit) || 10;

        // Chamar o serviço de paginação para obter os dados paginados
        const result = await PaginationServices.paginate(productRepository, page, limite, { id: "DESC" }, { productSituation: true, productCategory: true });

        res.status(200).json(result);
        return;

    } catch (error) {
        res.status(500).json({
            message: "Erro ao buscar produtos!",
        });
        return;
    }
});

// Rota GET para visualizar um produto específico
router.get("/products/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const productRepository = AppDataSource.getRepository(Product);

        // Buscar o produto pelo ID, já carregando situação e categoria
        const product = await productRepository.findOne({
            where: { id: parseInt(id as string) },
            relations: {
                productSituation: true,
                productCategory: true,
            },
        });

        if (!product) {
            res.status(404).json({
                message: "Produto não encontrado!",
            });
            return;
        }

        res.status(200).json(product);
        return;

    } catch (error) {
        res.status(500).json({
            message: "Erro ao buscar produto!",
        });
        return;
    }
});


// Rota POST para criar um novo produto
router.post("/products", verifyToken, async (req: Request, res: Response) => {
    try {
        const data = req.body;

        const schema = yup.object().shape({
            name: yup.string()
                .trim()
                .required("O campo name é obrigatório!")
                .min(3, "O campo name deve ter no mínimo 3 caracteres!"),
            slug: yup.string()
                .trim()
                .required("O campo slug é obrigatório!")
                .min(3, "O campo slug deve ter no mínimo 3 caracteres!")
                .max(255, "O campo slug deve ter no máximo 255 caracteres!"),
            description: yup.string()
                .trim()
                .required("O campo description é obrigatório!")
                .min(3, "O campo description deve ter no mínimo 3 caracteres!"),
            price: yup.number()
                .typeError("O campo price deve ser um número!")
                .required("O campo price é obrigatório!")
                .positive("O campo price deve ser maior que zero!"),
        });

        // O validate retorna os dados já tratados (com trim aplicado)
        const validatedData = await schema.validate(data, { abortEarly: false });

        // Gerar o slug automaticamente (ex.: "Camiseta Azul" -> "camiseta-azul")
        const slug = slugify(validatedData.name, { lower: true, strict: true });

        const productRepository = AppDataSource.getRepository(Product);

        // Verificar se já existe um produto com o mesmo slug
        const existingProduct = await productRepository.findOne({
            where: { slug },
        });

        if (existingProduct) {
            res.status(400).json({
                message: "Já existe um produto cadastrado com esse nome!",
            });
            return;
        }

        const newProduct = productRepository.create({ ...validatedData, slug });

        await productRepository.save(newProduct);

        res.status(201).json({
            message: "Produto criado com sucesso!",
            Product: newProduct,
        });
        return;

    } catch (error: any) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        // Segunda proteção: violação da chave unique do slug
        if (error?.code === "ER_DUP_ENTRY") {
            res.status(409).json({
                message: "Já existe um produto com esse nome (slug duplicado)!",
            });
            return;
        }

        res.status(500).json({
            message: "Erro ao criar produto!",
        });
        return;
    }
});


// Rota PUT para atualizar um produto existente
router.put("/products/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const productId = parseInt(id as string);

        const data = req.body;

        const schema = yup.object().shape({
            name: yup.string()
                .trim()
                .required("O campo name é obrigatório!")
                .min(3, "O campo name deve ter no mínimo 3 caracteres!"),
            slug: yup.string()
                .trim()
                .required("O campo slug é obrigatório!")
                .min(3, "O campo slug deve ter no mínimo 3 caracteres!")
                .max(255, "O campo slug deve ter no máximo 255 caracteres!"),
            description: yup.string()
                .trim()
                .required("O campo description é obrigatório!")
                .min(3, "O campo description deve ter no mínimo 3 caracteres!"),
            price: yup.number()
                .typeError("O campo price deve ser um número!")
                .required("O campo price é obrigatório!")
                .positive("O campo price deve ser maior que zero!"),
        });

        // O validate retorna os dados já tratados (com trim aplicado)
        const validatedData = await schema.validate(data, { abortEarly: false });

        const productRepository = AppDataSource.getRepository(Product);

        const product = await productRepository.findOneBy({ id: productId });

        if (!product) {
            res.status(404).json({
                message: "Produto não encontrado!",
            });
            return;
        }

        // O slug é sempre regerado a partir do name
        const slug = slugify(validatedData.name, { lower: true, strict: true });

        // Verificar se outro produto já usa esse slug
        const existingProduct = await productRepository.findOne({
            where: {
                slug,
                id: Not(productId), // Excluir o produto atual da verificação de duplicidade
            },
        });

        if (existingProduct) {
            res.status(400).json({
                message: "Já existe um produto cadastrado com esse nome!",
            });
            return;
        }

        productRepository.merge(product, { ...validatedData, slug });

        const updatedProduct = await productRepository.save(product);

        res.status(200).json({
            message: "Produto atualizado com sucesso!",
            Product: updatedProduct,
        });
        return;

    } catch (error: any) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        if (error?.code === "ER_DUP_ENTRY") {
            res.status(409).json({
                message: "Já existe um produto com esse nome (slug duplicado)!",
            });
            return;
        }

        res.status(500).json({
            message: "Erro ao atualizar produto!",
        });
        return;
    }
});

// Rota DELETE para excluir um produto existente
router.delete("/products/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const productRepository = AppDataSource.getRepository(Product);

        const product = await productRepository.findOneBy({ id: parseInt(id as string) });

        if (!product) {
            res.status(404).json({
                message: "Produto não encontrado!",
            });
            return;
        }

        await productRepository.remove(product);

        res.status(200).json({
            message: "Produto excluído com sucesso!",
        });
        return;

    } catch (error) {
        res.status(500).json({
            message: "Erro ao excluir produto!",
        });
        return;
    }
});

export default router;