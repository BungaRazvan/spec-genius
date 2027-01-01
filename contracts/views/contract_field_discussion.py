from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import SAFE_METHODS, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts import plan
from contracts.models import Contract, ContractComment, ContractField
from contracts.serializers import ContractFieldDiscussionCommentSerializer


class ContractFieldDiscussionView(APIView):
    permission_classes = [IsAuthenticated]

    def get_field(self, request, field_id):
        tenant = getattr(request, "tenant", None)
        if not tenant:
            raise PermissionDenied("Active workspace is required.")

        field = (
            ContractField.objects.select_related("record__contract")
            .filter(
                id=field_id,
                record__contract__tenant=tenant,
                record__contract__is_defunct=False,
                record__contract__kind=Contract.Kind.STANDARD,
            )
            .first()
        )
        if not field:
            raise NotFound("Field not found.")

        contract = field.record.contract
        if not request.user.has_perm("contracts.view_contract", contract):
            raise PermissionDenied("You cannot view this field discussion.")
        if request.method not in SAFE_METHODS and not plan.is_writable(tenant):
            raise PermissionDenied(plan.LOCKED_MESSAGE)
        return field

    def get(self, request, field_id):
        field = self.get_field(request, field_id)
        comments = ContractComment.objects.filter(
            version_family=field.record.contract.version_family,
            field_lineage=field.lineage_id,
            visibility=ContractComment.Visibility.INTERNAL,
        ).select_related("author")
        serializer = ContractFieldDiscussionCommentSerializer(
            comments, many=True
        )
        return Response(serializer.data)

    def post(self, request, field_id):
        field = self.get_field(request, field_id)
        serializer = ContractFieldDiscussionCommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(
            version_family=field.record.contract.version_family,
            record_lineage=field.record.lineage_id,
            field_lineage=field.lineage_id,
            author=request.user,
        )
        return Response(
            ContractFieldDiscussionCommentSerializer(comment).data,
            status=201,
        )
